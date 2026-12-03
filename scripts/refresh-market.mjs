/**
 * Pull a fundamentals snapshot for the sector desk.
 *
 * Financial statements and valuation ratios: Screener.in company pages.
 * Promoter pledge and a one-line description: Tickertape's public JSON.
 * Last traded price and day change: Yahoo Finance chart endpoint.
 *
 * Symbols are fixed in src/data/universe.json. Nothing from the visitor
 * is fetched. Run with: npm run refresh
 */
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const universe = JSON.parse(readFileSync(join(root, "src/data/universe.json"), "utf8"))

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"

function decode(html) {
  return html
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
}

function textOf(html) {
  return decode(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
}

function section(html, id) {
  const marker = `id="${id}"`
  const i = html.indexOf(marker)
  if (i < 0) return ""
  const j = html.indexOf("<section", i + marker.length)
  return html.slice(i, j === -1 ? i + 120000 : j)
}

function tableRows(chunk) {
  const rows = []
  const re = /<tr\b[^>]*>([\s\S]*?)<\/tr>/g
  let match
  while ((match = re.exec(chunk))) {
    const cells = []
    const cellRe = /<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g
    let cell
    while ((cell = cellRe.exec(match[1]))) cells.push(textOf(cell[1]))
    if (cells.some(Boolean)) rows.push(cells)
  }
  return rows
}

export function parseNum(raw) {
  if (raw == null) return null
  let s = String(raw).replace(/−/g, "-").replace(/,/g, "").replace(/%/g, "").replace(/₹/g, "").trim()
  if (!s || s === "-" || s === "—" || s === "NA") return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

function labelOf(cell) {
  return cell.replace(/\+\s*$/, "").replace(/\s+/g, " ").trim()
}

const YEAR = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})$/

function cleanHeader(cell) {
  return cell.replace(/\(S\)/gi, "").replace(/\s+/g, " ").trim()
}

function annualCells(header) {
  const columns = []
  header.forEach((cell, index) => {
    const clean = cleanHeader(cell)
    if (/\d+\s*m\b/i.test(clean)) return
    const match = clean.match(YEAR)
    if (!match) return
    columns.push({ index, month: match[1], year: Number(match[2]), label: `${match[1]} ${match[2]}` })
  })
  return columns
}

function headerRow(rows) {
  let best = null
  let bestYear = -1
  let bestCount = 0
  for (const row of rows) {
    const columns = annualCells(row)
    if (columns.length < 3) continue
    const maxYear = Math.max(...columns.map((column) => column.year))
    if (maxYear > bestYear || (maxYear === bestYear && columns.length > bestCount)) {
      best = row
      bestYear = maxYear
      bestCount = columns.length
    }
  }
  return best
}

function pickLatest(header) {
  const columns = annualCells(header)
  if (!columns.length) return null
  const latest = columns.reduce((chosen, column) => {
    if (column.year > chosen.year) return column
    if (column.year === chosen.year && column.index > chosen.index) return column
    return chosen
  })
  return {
    latest,
    series: columns.filter((column) => column.month === latest.month),
  }
}

function findRow(rows, names) {
  const wanted = names.map((name) => name.toLowerCase())
  return (
    rows.find((row) => wanted.includes(labelOf(row[0] ?? "").toLowerCase())) ?? null
  )
}

function cell(row, index) {
  if (!row || index < 0) return null
  return parseNum(row[index])
}

function cagrBlock(plain, label) {
  const start = plain.indexOf(label)
  if (start < 0) return null
  const slice = plain.slice(start, start + 220)
  const match = slice.match(/3 Years:\s*(-?\d+(?:\.\d+)?)%/)
  return match ? Number(match[1]) : null
}

function topRatios(html) {
  const chunk = section(html, "top-ratios")
  const out = {}
  const re = /<li\b[^>]*>([\s\S]*?)<\/li>/g
  let match
  while ((match = re.exec(chunk))) {
    const nameMatch = match[1].match(/class="name">([\s\S]*?)<\/span>/)
    if (!nameMatch) continue
    const name = textOf(nameMatch[1])
    const nums = []
    const numRe = /class="number">([^<]+)/g
    let num
    while ((num = numRe.exec(match[1]))) nums.push(parseNum(num[1]))
    out[name] = nums
  }
  return out
}

export function parseScreener(html, symbol) {
  if (!html.includes('id="top-ratios"')) {
    throw new Error("Page has no ratio block")
  }
  const title = textOf((html.match(/<title>([^<]+)<\/title>/) ?? [])[1] ?? "")
  const name = title.split(" share price")[0].replace(/\s+/g, " ").trim()
  if (!name || name.length < 2) throw new Error("Missing company name")

  const ratios = topRatios(html)
  const plChunk = section(html, "profit-loss")
  const plRows = tableRows(plChunk)
  const plHeader = headerRow(plRows)
  if (!plHeader) throw new Error("Missing profit and loss years")
  const plPick = pickLatest(plHeader)
  if (!plPick) throw new Error("Missing profit and loss years")
  const plIndex = plPick.latest.index
  const yearLabel = plPick.latest.label

  const sales = findRow(plRows, ["Sales", "Revenue"])
  const op = findRow(plRows, ["Operating Profit"])
  const opm = findRow(plRows, ["OPM %"])
  const interest = findRow(plRows, ["Interest"])
  const profit = findRow(plRows, ["Net Profit"])
  const financingMargin = findRow(plRows, ["Financing Margin %"])

  const plain = textOf(plChunk)
  const salesCagr3y = cagrBlock(plain, "Compounded Sales Growth")
  const profitCagr3y = cagrBlock(plain, "Compounded Profit Growth")

  const history = []
  for (const column of plPick.series) {
    history.push({
      year: `FY${column.year}`,
      revenue: cell(sales, column.index),
      profit: cell(profit, column.index),
    })
  }

  const bsRows = tableRows(section(html, "balance-sheet"))
  const bsHeader = headerRow(bsRows)
  const bsPick = bsHeader ? pickLatest(bsHeader) : null
  const bsIndex = bsPick ? bsPick.latest.index : -1
  const equityCapital = cell(findRow(bsRows, ["Equity Capital"]), bsIndex)
  const reserves = cell(findRow(bsRows, ["Reserves"]), bsIndex)
  const borrowings = cell(findRow(bsRows, ["Borrowings", "Borrowing"]), bsIndex)
  const assets = cell(findRow(bsRows, ["Total Assets"]), bsIndex)
  const equity =
    equityCapital == null && reserves == null ? null : (equityCapital ?? 0) + (reserves ?? 0)

  const shRows = tableRows(section(html, "shareholding"))
  const promoters = shRows.find((row) => labelOf(row[0] ?? "").toLowerCase().startsWith("promoter"))
  let promoterPct = null
  if (promoters) {
    for (let i = promoters.length - 1; i >= 0; i -= 1) {
      const n = parseNum(promoters[i])
      if (n != null) {
        promoterPct = n
        break
      }
    }
  }

  const revenueLatest = cell(sales, plIndex)
  const profitLatest = cell(profit, plIndex)
  const operatingProfit = cell(op, plIndex)
  const interestCost = cell(interest, plIndex)
  const price = ratios["Current Price"]?.[0] ?? null
  const bookValue = ratios["Book Value"]?.[0] ?? null
  const eps = cell(findRow(plRows, ["EPS in Rs"]), plIndex)
  const ratioRows = tableRows(section(html, "ratios"))
  const ratioHeader = headerRow(ratioRows)
  const ratioPick = ratioHeader ? pickLatest(ratioHeader) : null
  const ratioIndex = ratioPick ? ratioPick.latest.index : -1
  const ratioNumber = (names) => cell(findRow(ratioRows, names), ratioIndex)

  let debtToEquity = null
  if (borrowings != null && equity != null && equity > 0) {
    debtToEquity = borrowings / equity
  }

  let interestCoverage = null
  if (operatingProfit != null && interestCost != null && interestCost > 0 && operatingProfit > 0) {
    interestCoverage = operatingProfit / interestCost
  }

  let npm = null
  if (profitLatest != null && revenueLatest != null && revenueLatest !== 0) {
    npm = (profitLatest / revenueLatest) * 100
  }

  let roa = null
  if (profitLatest != null && assets != null && assets > 0) {
    roa = (profitLatest / assets) * 100
  }

  return {
    symbol,
    name,
    price,
    weekHigh: ratios["High / Low"]?.[0] ?? null,
    weekLow: ratios["High / Low"]?.[1] ?? null,
    marketCapCr: ratios["Market Cap"]?.[0] ?? null,
    pe: ratios["Stock P/E"]?.[0] ?? null,
    bookValue,
    pb: price != null && bookValue != null && bookValue > 0 ? price / bookValue : null,
    dividendYield: ratios["Dividend Yield"]?.[0] ?? null,
    roce: ratios.ROCE?.[0] ?? ratioNumber(["ROCE %", "ROCE"]),
    roe: ratios.ROE?.[0] ?? ratioNumber(["ROE %", "ROE"]),
    eps,
    roa,
    opm: cell(opm, plIndex),
    npm,
    financingMargin: cell(financingMargin, plIndex),
    interestCoverage,
    debtToEquity,
    equity,
    salesCagr3y,
    profitCagr3y,
    promoterPct,
    revenueLatest,
    profitLatest,
    yearLabel,
    history: history.slice(-6),
  }
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function getText(url) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,application/json" },
      redirect: "follow",
    })
    if (response.status === 429 || response.status >= 500) {
      await sleep(1200 * (attempt + 1))
      continue
    }
    const text = await response.text()
    return { status: response.status, text }
  }
  return { status: 0, text: "" }
}

async function getJson(url) {
  const { status, text } = await getText(url)
  if (status !== 200 || !text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function yearOf(label) {
  const match = String(label ?? "").match(/(\d{4})/)
  return match ? Number(match[1]) : 0
}

async function fetchScreener(symbol) {
  const encoded = encodeURIComponent(symbol)
  const targets = [
    [`https://www.screener.in/company/${encoded}/consolidated/`, "consolidated"],
    [`https://www.screener.in/company/${encoded}/`, "standalone"],
  ]
  let lastError = "Not found"
  let best = null
  for (const [url, statement] of targets) {
    const { status, text } = await getText(url)
    if (status === 200 && text.includes('id="top-ratios"')) {
      try {
        const parsed = parseScreener(text, symbol)
        parsed.statement = statement
        parsed.screenerUrl = url
        if (!best || yearOf(parsed.yearLabel) > yearOf(best.yearLabel)) best = parsed
        if (yearOf(parsed.yearLabel) >= 2025) return parsed
      } catch (error) {
        lastError = error.message
      }
    } else {
      lastError = status === 200 ? "Unexpected page" : `HTTP ${status}`
    }
    await sleep(300)
  }
  if (!best) throw new Error(lastError)
  return best
}

async function fetchColor(symbol) {
  const search = await getJson(
    `https://api.tickertape.in/search?text=${encodeURIComponent(symbol)}&types=stock`,
  )
  const stocks = search?.data?.stocks ?? []
  const hit =
    stocks.find((row) => String(row.ticker).toUpperCase() === symbol.toUpperCase()) ??
    stocks.find((row) => row.match === "EXACT")
  if (!hit?.sid) {
    console.log(`no tickertape match for ${symbol}`)
    return { pledgePct: null, description: null }
  }
  const [info, holdings] = await Promise.all([
    getJson(`https://api.tickertape.in/stocks/info/${encodeURIComponent(hit.sid)}`),
    getJson(`https://api.tickertape.in/stocks/holdings/${encodeURIComponent(hit.sid)}`),
  ])
  const series = Array.isArray(holdings?.data) ? holdings.data : []
  const latest = series.at(-1)
  const pledge = latest?.data?.plPctT
  const description = info?.data?.info?.description
  return {
    pledgePct: typeof pledge === "number" ? pledge : null,
    description: typeof description === "string" ? description.slice(0, 320) : null,
  }
}

async function fetchYahoo(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS?interval=1d&range=5d`
  const json = await getJson(url)
  const meta = json?.chart?.result?.[0]?.meta
  if (!meta || typeof meta.regularMarketPrice !== "number") return { price: null, changePct: null }
  const change = meta.regularMarketChangePercent
  return {
    price: meta.regularMarketPrice,
    changePct: typeof change === "number" ? change : null,
  }
}

async function pool(items, limit, worker) {
  const queue = [...items]
  const runners = Array.from({ length: limit }, async () => {
    while (queue.length) {
      const item = queue.shift()
      await worker(item)
    }
  })
  await Promise.all(runners)
}

async function checkFile(file) {
  const html = readFileSync(file, "utf8")
  const parsed = parseScreener(html, "TCS")
  console.log(JSON.stringify(parsed, null, 2))
}

async function main() {
  const check = process.argv.indexOf("--check")
  if (check !== -1) {
    await checkFile(process.argv[check + 1])
    return
  }

  const symbolArg = process.argv.indexOf("--symbols")
  const only =
    symbolArg === -1
      ? null
      : new Set(
          process.argv[symbolArg + 1]
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        )
  const dest = join(root, "src/data/snapshot.json")
  let stocks = []
  let errors = []
  if (only) {
    const existing = JSON.parse(readFileSync(dest, "utf8"))
    stocks = existing.stocks.filter((stock) => !only.has(stock.symbol))
    errors = (existing.errors ?? []).filter((error) => !only.has(error.symbol))
  }
  const write = () => {
    writeFileSync(
      dest,
      JSON.stringify(
        {
          asOf: new Date().toISOString(),
          sources: [
            "Screener.in company pages (financials, ratios, shareholding)",
            "Yahoo Finance chart (last price and day change)",
            ...(stocks.some((stock) => stock.pledgePct != null || stock.description)
              ? ["Tickertape public quotes (promoter pledge and a short description)"]
              : []),
          ],
          stocks,
          errors,
        },
        null,
        2,
      ),
    )
  }
  const list = []
  for (const sector of universe.sectors) {
    for (const symbol of sector.symbols) {
      if (only && !only.has(symbol)) continue
      list.push({ sector, symbol })
    }
  }

  for (const [index, item] of list.entries()) {
    const { sector, symbol } = item
    process.stdout.write(`[${index + 1}/${list.length}] ${symbol} `)
    try {
      const parsed = await fetchScreener(symbol)
      stocks.push({
        ...parsed,
        sectorSlug: sector.slug,
        lens: sector.lens,
        note: universe.notes[symbol] ?? null,
        pledgePct: null,
        description: null,
        changePct: null,
        quotePrice: null,
      })
      console.log(`ok  ${parsed.name}  PE ${parsed.pe}  ROE ${parsed.roe}`)
    } catch (error) {
      errors.push({ symbol, sector: sector.slug, reason: error.message })
      console.log(`FAIL ${error.message}`)
    }
    write()
    await sleep(450)
  }

  const needQuote = stocks.filter((stock) => only?.has(stock.symbol) || stock.changePct == null)
  await pool(needQuote, 3, async (stock) => {
    try {
      const quote = await fetchYahoo(stock.symbol)
      if (quote.price != null) {
        stock.quotePrice = quote.price
        stock.changePct = quote.changePct
        if (stock.bookValue != null && stock.bookValue > 0) {
          stock.pb = quote.price / stock.bookValue
        }
        stock.price = quote.price
      }
      if ((stock.pe == null || stock.pe <= 0) && stock.eps > 0 && stock.price > 0 && stock.profitLatest > 0) {
        stock.pe = stock.price / stock.eps
      }
    } catch {
      /* screener price remains */
    }
    await sleep(150)
  })

  const needColor = stocks.filter(
    (stock) => (!only || only.has(stock.symbol)) && (stock.pledgePct == null || !stock.description),
  )
  await pool(needColor, 2, async (stock) => {
    try {
      const color = await fetchColor(stock.symbol)
      stock.pledgePct = color.pledgePct
      stock.description = color.description
      if (color.pledgePct == null) console.log(`pledge missing ${stock.symbol}`)
    } catch (error) {
      console.log(`pledge failed ${stock.symbol} ${error.message}`)
    }
    await sleep(250)
  })

  const known = new Set(universe.sectors.flatMap((sector) => sector.symbols))
  errors = errors.filter((error) => known.has(error.symbol))
  write()
  console.log(`Wrote ${stocks.length} stocks, ${errors.length} errors → ${dest}`)
  if (errors.length) console.log(errors)
}

const isDirect = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isDirect) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}
