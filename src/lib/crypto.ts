import { chartFrame, type ChartFrameId } from "@/lib/chart-frames"
import { rsi } from "@/lib/technical"
import { loadMarketNews, type MarketNews } from "@/lib/crypto-news"
import { analyzeBars, backtestBars, visibleCandles, type Backtest, type ChartCandle, type Phase, type Side } from "@/lib/crypto-setup"

export type { ChartFrameId }

export type CryptoCall = "buy" | "sell" | "hold"
export type { MarketNews, ChartCandle, Backtest, Phase, Side }

export type CryptoCoin = {
  symbol: string
  name: string
  price: number | null
  changePct: number | null
  time: number | null
  candles: ChartCandle[]
  liveCandles: ChartCandle[]
  phase: Phase
  side: Side
  sma50: number | null
  sma200: number | null
  support: number | null
  supportName: string
  resistance: number | null
  resistanceName: string
  resistanceOverhead: boolean
  volumeContracting: boolean
  volumeRatio: number | null
  suggestion: string
  backtest: Backtest
}

export type CryptoBoard = {
  asOf: number | null
  coins: CryptoCoin[]
  news: MarketNews[]
}

export type LiveChart = {
  symbol: string
  frame: ChartFrameId
  price: number | null
  changePct: number | null
  time: number | null
  liveCandles: ChartCandle[]
}

export const CRYPTO_COINS = [
  { symbol: "BTC-USD", name: "Bitcoin" },
  { symbol: "ETH-USD", name: "Ethereum" },
  { symbol: "SOL-USD", name: "Solana" },
  { symbol: "BNB-USD", name: "BNB" },
  { symbol: "XRP-USD", name: "XRP" },
  { symbol: "DOGE-USD", name: "Dogecoin" },
  { symbol: "ADA-USD", name: "Cardano" },
  { symbol: "LINK-USD", name: "Chainlink" },
] as const

type ChartRead = {
  price: number | null
  average: number | null
  rsi: number | null
  dayChangePct: number | null
}

export function callFromRead(read: ChartRead): { call: CryptoCall; reason: string } {
  if (read.price == null || read.average == null || read.rsi == null || read.dayChangePct == null) {
    return { call: "hold", reason: "Not enough recent bars for a buy or sell read." }
  }
  const rsiLabel = Math.round(read.rsi).toString()
  if (read.rsi >= 72) {
    return { call: "sell", reason: `RSI ${rsiLabel} is stretched. The chart reads sell.` }
  }
  if (read.price < read.average && read.rsi < 45) {
    return { call: "sell", reason: `Price is under the 20-hour average and RSI is ${rsiLabel}. The chart reads sell.` }
  }
  if (read.price > read.average && read.dayChangePct > 0 && read.rsi >= 45 && read.rsi <= 68) {
    return {
      call: "buy",
      reason: `Price is above the 20-hour average, the last day is up, and RSI is ${rsiLabel}. The chart reads buy.`,
    }
  }
  return { call: "hold", reason: "The trend is mixed. The chart reads hold." }
}

export function readCloses(closes: number[]): ChartRead {
  const clean = closes.filter((value) => Number.isFinite(value))
  const price = clean.at(-1) ?? null
  if (clean.length < 21 || price == null) {
    return { price, average: null, rsi: null, dayChangePct: null }
  }
  const window = clean.slice(-20)
  const average = window.reduce((sum, value) => sum + value, 0) / window.length
  const prior = clean.length > 24 ? clean[clean.length - 25] : null
  const dayChangePct = prior != null && prior !== 0 ? ((price - prior) / prior) * 100 : null
  return { price, average, rsi: rsi(clean, 14), dayChangePct }
}

function numeric(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN
  return Number.isFinite(number) ? number : null
}

type YahooQuote = { open?: unknown; high?: unknown; low?: unknown; close?: unknown; volume?: unknown }

export function quoteFromPayload(payload: unknown) {
  const result = chartResult(payload)
  const meta = (result?.meta ?? {}) as Record<string, unknown>
  return {
    price: numeric(meta.regularMarketPrice),
    changePct: numeric(meta.regularMarketChangePercent),
    time: numeric(meta.regularMarketTime),
  }
}

/** Last 90 one-minute bars. Enough for a readable live chart, short enough to move. */
export const LIVE_BARS = 90

export function aggregateHours(bars: ReturnType<typeof parseDailyBars>, hours: number) {
  const size = hours * 60 * 60
  const groups = new Map<number, (typeof bars)[number]>()
  for (const bar of bars) {
    const time = Math.floor(bar.time / size) * size
    const existing = groups.get(time)
    if (!existing) {
      groups.set(time, { ...bar, time })
      continue
    }
    existing.high = Math.max(existing.high, bar.high)
    existing.low = Math.min(existing.low, bar.low)
    existing.close = bar.close
    existing.volume += bar.volume
  }
  return [...groups.values()].sort((a, b) => a.time - b.time)
}

export function candlesForFrame(payload: unknown, frameId: ChartFrameId): ChartCandle[] {
  const frame = chartFrame(frameId)
  if (!frame) return []
  let bars = parseDailyBars(payload)
  if (frame.intraday) bars = bars.filter((bar) => bar.time % 60 === 0)
  if ("hours" in frame) bars = aggregateHours(bars, frame.hours)
  if (frame.id === "1d") return visibleCandles(bars)
  return bars.slice(-frame.bars).map((bar) => ({ ...bar, sma50: null, sma200: null }))
}

export function liveCandlesFromPayload(payload: unknown): ChartCandle[] {
  return candlesForFrame(payload, "1m")
}

/** The forming candle follows the live quote, so the chart moves between minute closes. */
export function paintLivePrice(candles: ChartCandle[], price: number | null): ChartCandle[] {
  if (price == null || candles.length === 0) return candles
  const last = candles[candles.length - 1]
  return [
    ...candles.slice(0, -1),
    { ...last, close: price, high: Math.max(last.high, price), low: Math.min(last.low, price) },
  ]
}

export function liveChartFromPayload(symbol: string, payload: unknown, frame: ChartFrameId = "1m"): LiveChart {
  const quote = quoteFromPayload(payload)
  return { symbol, frame, ...quote, liveCandles: paintLivePrice(candlesForFrame(payload, frame), quote.price) }
}

export function parseDailyBars(payload: unknown) {
  const result = (payload as { chart?: { result?: Array<Record<string, unknown>> } })?.chart?.result?.[0]
  const timestamps = Array.isArray(result?.timestamp) ? result.timestamp : []
  const quote = ((result?.indicators as { quote?: YahooQuote[] } | undefined)?.quote?.[0] ?? {}) as YahooQuote
  const bars = []
  for (let index = 0; index < timestamps.length; index += 1) {
    const time = numeric(timestamps[index])
    const open = numeric(arrayAt(quote.open, index))
    const high = numeric(arrayAt(quote.high, index))
    const low = numeric(arrayAt(quote.low, index))
    const close = numeric(arrayAt(quote.close, index))
    const volume = numeric(arrayAt(quote.volume, index))
    if (time == null || open == null || high == null || low == null || close == null || volume == null) continue
    bars.push({ time, open, high, low, close, volume })
  }
  return bars
}

function chartResult(payload: unknown) {
  return (payload as { chart?: { result?: Array<Record<string, unknown>> } })?.chart?.result?.[0]
}

export function coinFromPayload(symbol: string, name: string, payload: unknown): CryptoCoin {
  const quote = quoteFromPayload(payload)
  const bars = parseDailyBars(payload)
  const setup = analyzeBars(bars)
  const backtest = backtestBars(bars)
  const last = bars.at(-1)
  return {
    symbol,
    name,
    price: quote.price ?? last?.close ?? null,
    changePct: quote.changePct,
    time: quote.time ?? last?.time ?? null,
    candles: visibleCandles(bars),
    liveCandles: [],
    phase: setup?.phase ?? "none",
    side: setup?.side ?? "flat",
    sma50: setup?.sma50 ?? null,
    sma200: setup?.sma200 ?? null,
    support: setup?.support.value ?? null,
    supportName: setup?.support.name ?? "50 DMA",
    resistance: setup?.resistance.value ?? null,
    resistanceName: setup?.resistance.name ?? "200 DMA",
    resistanceOverhead: setup?.resistanceOverhead ?? false,
    volumeContracting: setup?.volumeContracting ?? false,
    volumeRatio: setup?.volumeRatio ?? null,
    suggestion: setup?.suggestion ?? "The daily chart did not load, so there is no plan yet.",
    backtest,
  }
}

function arrayAt(value: unknown, index: number) {
  return Array.isArray(value) ? value[index] : null
}

export function emptyCoin(symbol: string, name: string): CryptoCoin {
  return {
    symbol,
    name,
    price: null,
    changePct: null,
    time: null,
    candles: [],
    liveCandles: [],
    phase: "none",
    side: "flat",
    sma50: null,
    sma200: null,
    support: null,
    supportName: "50 DMA",
    resistance: null,
    resistanceName: "200 DMA",
    resistanceOverhead: false,
    volumeContracting: false,
    volumeRatio: null,
    suggestion: "The live chart did not load.",
    backtest: { trades: 0, wins: 0, losses: 0, averageReturnPct: null, cases: [] },
  }
}

async function fetchYahooChart(symbol: string, range: string, interval: string) {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`)
  url.searchParams.set("range", range)
  url.searchParams.set("interval", interval)
  const response = await fetch(url, {
    headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) return null
  return response.json() as Promise<unknown>
}

export async function loadLiveChart(symbol: string, frameId: ChartFrameId): Promise<LiveChart | null> {
  const frame = chartFrame(frameId)
  if (!frame || !CRYPTO_COINS.some((coin) => coin.symbol === symbol)) return null
  const payload = await fetchYahooChart(symbol, frame.range, frame.interval)
  if (!payload) return null
  return liveChartFromPayload(symbol, payload, frame.id)
}

export async function loadCryptoBoard(): Promise<CryptoBoard> {
  const [coins, news] = await Promise.all([
    Promise.all(
      CRYPTO_COINS.map(async (coin) => {
        try {
          const daily = await fetchYahooChart(coin.symbol, "2y", "1d")
          if (!daily) return emptyCoin(coin.symbol, coin.name)
          return coinFromPayload(coin.symbol, coin.name, daily)
        } catch {
          return emptyCoin(coin.symbol, coin.name)
        }
      }),
    ),
    loadMarketNews(),
  ])
  const times = coins.flatMap((coin) => (coin.time != null ? [coin.time] : []))
  return { asOf: times.length ? Math.max(...times) : null, coins, news }
}
