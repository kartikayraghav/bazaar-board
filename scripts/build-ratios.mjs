/**
 * Pulls the ratios Screener shows on each industry screen: P/E, market cap,
 * dividend yield, quarterly profit change, quarterly sales change, and ROCE.
 */
import { writeFile } from "node:fs/promises"

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const OUT = new URL("../src/data/ratios.json", import.meta.url)

async function fetchHtml(url) {
  let lastError
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": UA, accept: "text/html" },
        signal: AbortSignal.timeout(25000),
      })
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`${response.status} ${url}`)
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)))
        continue
      }
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      return response.text()
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)))
    }
  }
  throw lastError
}

async function pool(items, limit, worker) {
  const results = new Array(items.length)
  let cursor = 0
  async function run() {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await worker(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()))
  return results
}

function decode(value) {
  return value.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
}

function numberFrom(text) {
  const cleaned = text.replace(/,/g, "").replace(/%/g, "").trim()
  if (!cleaned || cleaned === "-" || cleaned === "—") return null
  const value = Number(cleaned)
  return Number.isFinite(value) ? value : null
}

function rowsFromHtml(html) {
  const found = []
  for (const match of html.matchAll(/<tr[^>]*data-row-company[^>]*>([\s\S]*?)<\/tr>/g)) {
    const row = match[1]
    const href = row.match(/\/company\/([^"/]+)/)
    if (!href) continue
    const symbol = decodeURIComponent(decode(href[1])).toUpperCase()
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) =>
      decode(cell[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(),
    )
    if (cells.length < 11 || !/^\d+\.$/.test(cells[0])) continue
    found.push({
      symbol,
      pe: numberFrom(cells[3]),
      marketCapCr: numberFrom(cells[4]),
      dividendYield: numberFrom(cells[5]),
      profitVar: numberFrom(cells[7]),
      salesVar: numberFrom(cells[9]),
      roce: numberFrom(cells[10]),
    })
  }
  return found
}

function maxPage(html) {
  let max = 1
  for (const match of html.matchAll(/[?&]page=(\d+)/g)) max = Math.max(max, Number(match[1]))
  return max
}

const overview = await fetchHtml("https://www.screener.in/market/")
const sectorPaths = new Map()
for (const match of overview.matchAll(/href="\/market\/(IN\d+)\/(IN\d+)\//g)) {
  const code = match[2]
  if (!sectorPaths.has(code)) sectorPaths.set(code, `https://www.screener.in/market/${match[1]}/${code}/`)
}
console.log(`Sector screens: ${sectorPaths.size}`)

const ratios = new Map()
const firstPages = await pool([...sectorPaths.values()], 3, async (url) => {
  const html = await fetchHtml(url)
  return { url, html, pages: maxPage(html), rows: rowsFromHtml(html) }
})

const jobs = []
for (const sector of firstPages) {
  for (const row of sector.rows) if (!ratios.has(row.symbol)) ratios.set(row.symbol, row)
  for (let page = 2; page <= Math.min(sector.pages, 40); page++) jobs.push(`${sector.url}?page=${page}`)
  console.log(`${sector.url} page 1: ${sector.rows.length}, up to ${sector.pages}`)
}

const failed = []
await pool(jobs, 3, async (url) => {
  try {
    const html = await fetchHtml(url)
    for (const row of rowsFromHtml(html)) if (!ratios.has(row.symbol)) ratios.set(row.symbol, row)
  } catch (error) {
    failed.push(url)
    console.warn(`retry later ${url}: ${error instanceof Error ? error.message : error}`)
  }
})

for (const url of failed) {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  try {
    const html = await fetchHtml(url)
    for (const row of rowsFromHtml(html)) if (!ratios.has(row.symbol)) ratios.set(row.symbol, row)
    console.log(`recovered ${url}`)
  } catch (error) {
    console.warn(`skip ${url}: ${error instanceof Error ? error.message : error}`)
  }
}

const stocks = Object.fromEntries([...ratios.entries()].sort((a, b) => a[0].localeCompare(b[0])))
const payload = {
  asOf: new Date().toISOString(),
  source: "Screener industry screens",
  count: ratios.size,
  stocks,
}
await writeFile(OUT, `${JSON.stringify(payload)}\n`)
console.log(`Wrote ${ratios.size} ratio rows`)
