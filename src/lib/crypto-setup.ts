export type DailyBar = {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export type Phase = "accumulation" | "manipulation" | "distribution" | "none"
export type Side = "long" | "short" | "flat"

export type MaLevel = {
  name: "50 DMA" | "200 DMA"
  value: number
}

export type Setup = {
  phase: Phase
  side: Side
  sma50: number
  sma200: number
  support: MaLevel
  resistance: MaLevel
  resistanceOverhead: boolean
  volumeContracting: boolean
  volumeRatio: number | null
  suggestion: string
}

export type BacktestTrade = {
  time: number
  phase: Phase
  side: Exclude<Side, "flat">
  entry: number
  exit: number
  returnPct: number
}

export type Backtest = {
  trades: number
  wins: number
  losses: number
  averageReturnPct: number | null
  cases: BacktestTrade[]
}

const HOLD_DAYS = 10
const VISIBLE_BARS = 160

export function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function sma(values: number[], period: number) {
  if (values.length < period) return null
  return average(values.slice(-period))
}

export function smaSeries(values: number[], period: number) {
  return values.map((_, index) => (index + 1 < period ? null : average(values.slice(index + 1 - period, index + 1))))
}

/** Recent 10 sessions against the 30 sessions before them. Under 0.8 is contraction. */
export function volumeContraction(volumes: number[]) {
  if (volumes.length < 40) return { contracting: false, ratio: null }
  const recent = average(volumes.slice(-10))
  const baseline = average(volumes.slice(-40, -10))
  if (baseline === 0) return { contracting: false, ratio: null }
  const ratio = recent / baseline
  return { contracting: ratio < 0.8, ratio }
}

export function dmaLevels(close: number, sma50: number, sma200: number) {
  const levels: MaLevel[] = [
    { name: "50 DMA", value: sma50 },
    { name: "200 DMA", value: sma200 },
  ]
  const below = levels.filter((level) => level.value <= close).sort((a, b) => b.value - a.value)
  const above = levels.filter((level) => level.value > close).sort((a, b) => a.value - b.value)
  const support = below[0] ?? [...levels].sort((a, b) => a.value - b.value)[0]
  const resistance = above[0] ?? [...levels].sort((a, b) => b.value - a.value)[0]
  return { support, resistance, resistanceOverhead: above.length > 0 }
}

/** A bar pierced the 50 DMA and closed back above it, without a volume climax. */
export function swept50Dma(bars: DailyBar[], sma50: number) {
  if (bars.length < 4) return false
  const recent = bars.slice(-3)
  const baselineBars = bars.slice(-33, -3)
  const baseline = baselineBars.length ? average(baselineBars.map((bar) => bar.volume)) : null
  const last = bars[bars.length - 1]
  if (last.close <= sma50) return false
  return recent.some((bar) => {
    const pierced = bar.low < sma50 && bar.close > sma50
    const quiet = baseline == null || baseline === 0 || bar.volume < baseline * 1.5
    return pierced && quiet
  })
}

export function classifySetup(input: {
  close: number
  sma50: number
  sma200: number
  volumeContracting: boolean
  volumeRatio: number | null
  swept: boolean
}): Setup {
  const levels = dmaLevels(input.close, input.sma50, input.sma200)
  const extended = input.close > input.sma50 * 1.08
  const belowBoth = input.close < input.sma50 && input.close < input.sma200
  const expanding = input.volumeRatio != null && input.volumeRatio > 1.15
  const near50 = Math.abs(input.close - input.sma50) / input.sma50 <= 0.04
  const lower = Math.min(input.sma50, input.sma200)
  const upper = Math.max(input.sma50, input.sma200)
  const between = input.close >= lower && input.close <= upper

  let phase: Phase = "none"
  if (input.swept) phase = "manipulation"
  else if ((extended && !input.volumeContracting) || (belowBoth && expanding)) phase = "distribution"
  else if (input.volumeContracting && (near50 || between) && !extended) phase = "accumulation"

  const side: Side =
    phase === "accumulation"
      ? "long"
      : phase === "manipulation"
        ? input.close >= input.sma200
          ? "long"
          : "short"
        : phase === "distribution" && input.close < input.sma50
          ? "short"
          : "flat"

  return {
    phase,
    side,
    sma50: input.sma50,
    sma200: input.sma200,
    support: levels.support,
    resistance: levels.resistance,
    resistanceOverhead: levels.resistanceOverhead,
    volumeContracting: input.volumeContracting,
    volumeRatio: input.volumeRatio,
    suggestion: suggestionFor(phase, side, input, levels.resistanceOverhead),
  }
}

function suggestionFor(
  phase: Phase,
  side: Side,
  input: { close: number; sma50: number; sma200: number; volumeContracting: boolean },
  resistanceOverhead: boolean,
): string {
  const dma50 = usd(input.sma50)
  const dma200 = usd(input.sma200)
  const volume = input.volumeContracting ? "Volume is contracting." : "Volume is not contracting."
  if (phase === "manipulation") {
    const lean = side === "long" ? "long, with the 200 DMA" : "short, against a close still under the 200 DMA"
    return `Price swept the 50 DMA and closed back above it. Treat the sweep as manipulation and plan ${lean}. The 50 DMA at ${dma50} is the line to hold. The 200 DMA is ${dma200}. ${volume}`
  }
  if (phase === "accumulation") {
    return `This is accumulation. Plan a long while the daily close holds the nearer average. Support is the average under price, with the 50 DMA at ${dma50} and the 200 DMA at ${dma200}. Step aside on a daily close through the 200 DMA against the trade. ${volume}`
  }
  if (phase === "distribution") {
    if (side === "short") {
      return `This is distribution. Price is under the 50 DMA at ${dma50}, so the future plan is a short toward the next average, with the 200 DMA at ${dma200} as the other reference. ${volume}`
    }
    return `This is distribution. Do not chase a long. A short starts only after a daily close under the 50 DMA at ${dma50}. The 200 DMA at ${dma200} is ${resistanceOverhead ? "overhead resistance" : "deeper support"}. ${volume}`
  }
  return `No accumulation, manipulation, or distribution setup. Wait until price meets the 50 DMA at ${dma50} with quieter volume. The 200 DMA is ${dma200}. ${volume}`
}

export function analyzeBars(bars: DailyBar[]): Setup | null {
  const closes = bars.map((bar) => bar.close)
  const sma50 = sma(closes, 50)
  const sma200 = sma(closes, 200)
  if (sma50 == null || sma200 == null) return null
  const volume = volumeContraction(bars.map((bar) => bar.volume))
  return classifySetup({
    close: closes[closes.length - 1],
    sma50,
    sma200,
    volumeContracting: volume.contracting,
    volumeRatio: volume.ratio,
    swept: swept50Dma(bars, sma50),
  })
}

export function backtestBars(bars: DailyBar[]): Backtest {
  const cases: BacktestTrade[] = []
  let nextFree = 0
  for (let index = 199; index < bars.length - HOLD_DAYS; index += 1) {
    if (index < nextFree) continue
    const setup = analyzeBars(bars.slice(0, index + 1))
    if (!setup || setup.side === "flat") continue
    const entry = bars[index + 1].open
    const exit = bars[index + HOLD_DAYS].close
    if (!(entry > 0) || !(exit > 0)) continue
    const raw = ((exit - entry) / entry) * 100
    cases.push({
      time: bars[index].time,
      phase: setup.phase,
      side: setup.side,
      entry,
      exit,
      returnPct: setup.side === "long" ? raw : -raw,
    })
    nextFree = index + HOLD_DAYS
  }
  const wins = cases.filter((item) => item.returnPct > 0).length
  const averageReturnPct = cases.length ? average(cases.map((item) => item.returnPct)) : null
  return {
    trades: cases.length,
    wins,
    losses: cases.length - wins,
    averageReturnPct,
    cases: cases.slice(-5).reverse(),
  }
}

export type ChartCandle = DailyBar & {
  sma50: number | null
  sma200: number | null
}

export function visibleCandles(bars: DailyBar[]): ChartCandle[] {
  const closes = bars.map((bar) => bar.close)
  const sma50s = smaSeries(closes, 50)
  const sma200s = smaSeries(closes, 200)
  const start = Math.max(0, bars.length - VISIBLE_BARS)
  return bars.slice(start).map((bar, offset) => {
    const index = start + offset
    return { ...bar, sma50: sma50s[index], sma200: sma200s[index] }
  })
}

function usd(value: number) {
  const digits = value >= 1000 ? 0 : value >= 1 ? 2 : 4
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits })}`
}
