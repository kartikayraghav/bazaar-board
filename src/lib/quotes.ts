export type Quote = {
  price: number
  changePct: number | null
  dayHigh: number | null
  dayLow: number | null
  volume: number | null
  time: number | null
}

const TTL_MS = 15_000
const cache = new Map<string, { at: number; quote: Quote | null }>()

function numeric(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN
  return Number.isFinite(number) ? number : null
}

export function parseSpark(payload: unknown): Record<string, Quote> {
  const rows = (payload as { spark?: { result?: unknown } })?.spark?.result
  if (!Array.isArray(rows)) return {}
  const quotes: Record<string, Quote> = {}
  for (const item of rows) {
    const row = item as { symbol?: string; response?: Array<{ meta?: Record<string, unknown> }> }
    const meta = row.response?.[0]?.meta
    if (!meta) continue
    const raw = String(meta.symbol ?? row.symbol ?? "")
    const symbol = raw.replace(/\.NS$/i, "").toUpperCase()
    const price = numeric(meta.regularMarketPrice)
    if (!symbol || price == null) continue
    quotes[symbol] = {
      price,
      changePct: numeric(meta.regularMarketChangePercent),
      dayHigh: numeric(meta.regularMarketDayHigh),
      dayLow: numeric(meta.regularMarketDayLow),
      volume: numeric(meta.regularMarketVolume),
      time: numeric(meta.regularMarketTime),
    }
  }
  return quotes
}

async function fetchSpark(symbols: string[]): Promise<Record<string, Quote>> {
  const url = new URL("https://query1.finance.yahoo.com/v7/finance/spark")
  url.searchParams.set("symbols", symbols.map((symbol) => `${symbol}.NS`).join(","))
  url.searchParams.set("range", "1d")
  url.searchParams.set("interval", "1d")
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "Mozilla/5.0",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) return {}
  return parseSpark(await response.json())
}

export async function fetchQuotes(symbols: string[]): Promise<Record<string, Quote | null>> {
  const now = Date.now()
  const result: Record<string, Quote | null> = {}
  const needed: string[] = []
  for (const symbol of symbols) {
    const hit = cache.get(symbol)
    if (hit && now - hit.at < TTL_MS) result[symbol] = hit.quote
    else needed.push(symbol)
  }

  const chunks: string[][] = []
  for (let index = 0; index < needed.length; index += 20) chunks.push(needed.slice(index, index + 20))

  await Promise.all(
    chunks.map(async (chunk) => {
      let parsed: Record<string, Quote> = {}
      try {
        parsed = await fetchSpark(chunk)
      } catch {
        parsed = {}
      }
      const at = Date.now()
      for (const symbol of chunk) {
        const quote = parsed[symbol] ?? null
        cache.set(symbol, { at, quote })
        result[symbol] = quote
      }
    }),
  )

  return result
}
