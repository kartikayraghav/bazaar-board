import { readFileSync, writeFileSync } from "node:fs"
import { indicatorsFromCloses, type TechnicalSnapshot } from "../src/lib/technical"

type ListingFile = { stocks: Array<{ symbol: string }> }

const listings = JSON.parse(readFileSync(new URL("../src/data/listings.json", import.meta.url), "utf8")) as ListingFile
const symbols = listings.stocks.map((stock) => stock.symbol)
const stocks: Record<string, TechnicalSnapshot> = {}
const failed: string[] = []

async function closesFor(symbol: string): Promise<number[] | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS?range=1y&interval=1d&includePrePost=false`
  const response = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 429 || response.status === 503) {
    const error = new Error(String(response.status))
    throw error
  }
  if (!response.ok) return null
  const payload = (await response.json()) as {
    chart?: { result?: Array<{ indicators?: { quote?: Array<{ close?: Array<number | null> }> } }> }
  }
  const closes = payload.chart?.result?.[0]?.indicators?.quote?.[0]?.close
  if (!Array.isArray(closes)) return null
  return closes.filter((close): close is number => typeof close === "number" && Number.isFinite(close) && close > 0)
}

async function pull(symbol: string) {
  const closes = await closesFor(symbol)
  const snapshot = closes ? indicatorsFromCloses(closes) : null
  if (snapshot) stocks[symbol] = snapshot
  else failed.push(symbol)
}

async function main() {
  const queue = [...symbols]
  let cursor = 0
  const concurrency = 6

  async function worker() {
    while (cursor < queue.length) {
      const index = cursor
      cursor += 1
      const symbol = queue[index]
      try {
        await pull(symbol)
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 1200))
        try {
          await pull(symbol)
        } catch {
          failed.push(symbol)
        }
      }
      if ((index + 1) % 200 === 0) console.log(`fetched ${index + 1} / ${queue.length}, kept ${Object.keys(stocks).length}`)
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()))

  const file = {
    asOf: new Date().toISOString(),
    source: "Yahoo Finance daily chart, 1 year",
    count: Object.keys(stocks).length,
    failed: failed.length,
    stocks,
  }
  writeFileSync(new URL("../src/data/technicals.json", import.meta.url), JSON.stringify(file))
  console.log(`Wrote ${file.count} technical snapshots, ${failed.length} missing`)
}

void main()
