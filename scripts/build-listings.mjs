/**
 * Builds src/data/listings.json: every equity on the NSE list, with an industry.
 *
 * Symbols come from the NSE equity master. Industry comes from Screener's
 * public industry pages (NSE classification), then the Nifty Total Market
 * constituent file, then a public issuer master for anything still left over.
 */
import { writeFile } from "node:fs/promises"
import { assignRenewable } from "./renewable-symbols.mjs"

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const OUT = new URL("../src/data/listings.json", import.meta.url)

const EQUITY_URL = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv"
const INDEX_URL = "https://nsearchives.nseindia.com/content/indices/ind_niftytotalmarket_list.csv"
const MASTER_URL =
  "https://raw.githubusercontent.com/rupak-sarkar/screener_view/main/BSE%20NSE%20MasterEquity%20list.csv"

async function text(url) {
  const response = await fetch(url, {
    headers: { "user-agent": UA, accept: "text/html,text/csv,*/*" },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response.text()
}

function parseCsv(source) {
  const rows = []
  let row = []
  let cell = ""
  let quoted = false
  const input = source.replace(/^\uFEFF/, "")
  for (let i = 0; i < input.length; i++) {
    const char = input[i]
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += char
      continue
    }
    if (char === '"') {
      quoted = true
      continue
    }
    if (char === ",") {
      row.push(cell)
      cell = ""
      continue
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i++
      row.push(cell)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      cell = ""
      continue
    }
    cell += char
  }
  if (cell.length || row.length) {
    row.push(cell)
    if (row.some((value) => value.trim())) rows.push(row)
  }
  const headers = rows[0].map((header) => header.trim())
  return rows.slice(1).map((values) => {
    const record = {}
    headers.forEach((header, index) => {
      record[header] = (values[index] ?? "").trim()
    })
    return record
  })
}

function decode(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
}

function nameKey(value) {
  return decode(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function slugify(value) {
  const slug = nameKey(value).replace(/\s+/g, "-")
  return slug || "not-classified"
}

function symbolsFromHtml(html) {
  const found = new Set()
  const pattern = /href="\/company\/([^"/]+)/g
  for (const match of html.matchAll(pattern)) {
    const symbol = decodeURIComponent(decode(match[1])).toUpperCase()
    if (symbol && !symbol.includes(" ")) found.add(symbol)
  }
  return [...found]
}

function maxPage(html) {
  let max = 1
  for (const match of html.matchAll(/[?&]page=(\d+)/g)) {
    max = Math.max(max, Number(match[1]))
  }
  return max
}

async function fetchHtml(url) {
  let lastError
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": UA, accept: "text/html" },
        signal: AbortSignal.timeout(25000),
      })
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`${response.status} ${url}`)
        await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)))
        continue
      }
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      return response.text()
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)))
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

const [equityCsv, indexCsv, masterCsv, overview] = await Promise.all([
  text(EQUITY_URL),
  text(INDEX_URL),
  text(MASTER_URL),
  fetchHtml("https://www.screener.in/market/"),
])

const equities = parseCsv(equityCsv).map((row) => ({
  symbol: row.SYMBOL,
  name: row["NAME OF COMPANY"],
  series: row.SERIES,
  isin: row["ISIN NUMBER"],
}))
console.log(`NSE equity list: ${equities.length}`)

const indexIndustry = new Map()
for (const row of parseCsv(indexCsv)) {
  if (row.Symbol && row.Industry) indexIndustry.set(row.Symbol.toUpperCase(), row.Industry)
}
console.log(`Index industries: ${indexIndustry.size}`)

const masterIndustry = new Map()
for (const row of parseCsv(masterCsv)) {
  const symbol = (row["NSE Code"] || "").toUpperCase()
  const industry = row["Industry Name"] || ""
  if (symbol && industry) masterIndustry.set(symbol, industry)
}

const sectorPaths = new Map()
for (const match of overview.matchAll(/href="\/market\/(IN\d+)\/(IN\d+)\//g)) {
  const macro = match[1]
  const code = match[2]
  if (!sectorPaths.has(code)) sectorPaths.set(code, `https://www.screener.in/market/${macro}/${code}/`)
}
console.log(`Sector pages: ${sectorPaths.size}`)

const officialByKey = new Map()
for (const name of indexIndustry.values()) officialByKey.set(nameKey(name), name)

const firstPages = await pool([...sectorPaths.entries()], 6, async ([code, url]) => {
  const html = await fetchHtml(url)
  const heading = decode((html.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1] ?? "").replace(/<[^>]+>/g, ""))
  const rawName = heading.replace(/\s+companies$/i, "").trim() || code
  const name = officialByKey.get(nameKey(rawName)) ?? rawName
  return { code, url, name, html, pages: maxPage(html), symbols: symbolsFromHtml(html) }
})

const screenerSector = new Map()
const jobs = []
for (const sector of firstPages) {
  for (const symbol of sector.symbols) screenerSector.set(symbol, sector.name)
  for (let page = 2; page <= Math.min(sector.pages, 40); page++) {
    jobs.push({ name: sector.name, url: `${sector.url}?page=${page}` })
  }
  console.log(`${sector.name}: page 1 has ${sector.symbols.length}, up to page ${sector.pages}`)
}

const failed = []
await pool(jobs, 3, async (job) => {
  try {
    const html = await fetchHtml(job.url)
    const symbols = symbolsFromHtml(html)
    for (const symbol of symbols) screenerSector.set(symbol, job.name)
  } catch (error) {
    failed.push(job)
    console.warn(`retry later ${job.url}: ${error instanceof Error ? error.message : error}`)
  }
})

for (const job of failed) {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  try {
    const html = await fetchHtml(job.url)
    const symbols = symbolsFromHtml(html)
    for (const symbol of symbols) screenerSector.set(symbol, job.name)
    console.log(`recovered ${job.url} (${symbols.length})`)
  } catch (error) {
    console.warn(`skip ${job.url}: ${error instanceof Error ? error.message : error}`)
  }
}
console.log(`Screener symbols: ${screenerSector.size}`)

const stocks = equities
  .filter((row) => row.symbol)
  .map((row) => {
    const fromScreener = screenerSector.get(row.symbol)
    const fromIndex = indexIndustry.get(row.symbol)
    const fromMaster = masterIndustry.get(row.symbol)
    const masterOfficial = fromMaster ? officialByKey.get(nameKey(fromMaster)) : null
    const sector = fromScreener || fromIndex || masterOfficial || (fromMaster ? decode(fromMaster) : "Not classified")
    return {
      symbol: row.symbol,
      name: row.name,
      series: row.series || "EQ",
      sector,
      sectorSlug: slugify(sector),
    }
  })
  .sort((a, b) => a.symbol.localeCompare(b.symbol))

const renewable = assignRenewable(stocks)
console.log(`Renewable energy: ${renewable}`)

const counts = new Map()
for (const stock of stocks) counts.set(stock.sector, (counts.get(stock.sector) ?? 0) + 1)
const sectors = [...counts.entries()]
  .map(([name, count]) => ({ slug: slugify(name), name, count }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

const classified = stocks.filter((stock) => stock.sector !== "Not classified").length
const payload = {
  asOf: new Date().toISOString(),
  equityCount: stocks.length,
  classified,
  sources: [
    "NSE equity list",
    "Screener industry pages",
    "Nifty Total Market constituents",
  ],
  sectors,
  stocks,
}

await writeFile(OUT, `${JSON.stringify(payload)}\n`)
console.log(`Wrote ${stocks.length} listings, ${classified} classified, ${sectors.length} industries`)
