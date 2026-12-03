import { pct } from "@/lib/format"
import { bandFor, median, percentileRank } from "@/lib/score"
import type { BandId } from "@/lib/types"

export type TechnicalSnapshot = {
  close: number
  bars: number
  sma50: number | null
  sma200: number | null
  rsi14: number | null
  return3m: number | null
  return6m: number | null
  rangePos: number | null
}

export type TechnicalInput = {
  symbol: string
  name: string
  sector: string
  technical: TechnicalSnapshot | null
}

export type ScoreNote = {
  label: string
  detail: string
}

export type TechnicalScore = {
  symbol: string
  name: string
  sector: string
  score: number | null
  bandId: BandId
  bandLabel: string
  rank: number
  peerCount: number
  notes: ScoreNote[]
}

type Part = {
  key: "sma50" | "sma200" | "return3m" | "return6m" | "rsi" | "range"
  weight: number
  label: string
}

const PARTS: Part[] = [
  { key: "sma50", weight: 0.26, label: "50-day trend" },
  { key: "sma200", weight: 0.2, label: "200-day trend" },
  { key: "return3m", weight: 0.16, label: "Three-month return" },
  { key: "return6m", weight: 0.14, label: "Six-month return" },
  { key: "rsi", weight: 0.16, label: "RSI" },
  { key: "range", weight: 0.08, label: "Year range" },
]

function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Wilder RSI. A flat or rising series with no losses reads as 100. */
export function rsi(closes: number[], period = 14): number | null {
  if (closes.length <= period) return null
  let gain = 0
  let loss = 0
  for (let index = 1; index <= period; index += 1) {
    const diff = closes[index] - closes[index - 1]
    if (diff >= 0) gain += diff
    else loss -= diff
  }
  let avgGain = gain / period
  let avgLoss = loss / period
  for (let index = period + 1; index < closes.length; index += 1) {
    const diff = closes[index] - closes[index - 1]
    const up = diff > 0 ? diff : 0
    const down = diff < 0 ? -diff : 0
    avgGain = (avgGain * (period - 1) + up) / period
    avgLoss = (avgLoss * (period - 1) + down) / period
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100
  return 100 - 100 / (1 + avgGain / avgLoss)
}

/** Steady trends (about 50 to 68) score higher than a breakdown or a blow-off. */
export function rsiHealth(value: number): number {
  if (value >= 50 && value <= 68) return 1 - Math.abs(value - 58) / 30
  if (value > 68) return Math.max(0.05, 0.75 - (value - 68) / 50)
  return Math.max(0.05, 0.7 - (50 - value) / 40)
}

function gap(close: number, averagePrice: number | null, low: number, high: number): number | null {
  if (averagePrice == null || averagePrice <= 0) return null
  const raw = close / averagePrice - 1
  return Math.min(high, Math.max(low, raw))
}

function cappedReturn(value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null
  return Math.min(0.8, Math.max(-0.5, value))
}

export function indicatorsFromCloses(closes: number[]): TechnicalSnapshot | null {
  const series = closes.filter((close) => Number.isFinite(close) && close > 0)
  if (series.length < 16) return null
  const close = series[series.length - 1]
  const window = series.slice(-Math.min(252, series.length))
  const high = Math.max(...window)
  const low = Math.min(...window)
  return {
    close,
    bars: series.length,
    sma50: series.length >= 50 ? average(series.slice(-50)) : null,
    sma200: series.length >= 200 ? average(series.slice(-200)) : null,
    rsi14: rsi(series, 14),
    return3m: series.length >= 64 ? close / series[series.length - 64] - 1 : null,
    return6m: series.length >= 127 ? close / series[series.length - 127] - 1 : null,
    rangePos: series.length >= 40 && high > low ? (close - low) / (high - low) : null,
  }
}

function partValue(part: Part, snapshot: TechnicalSnapshot | null): number | null {
  if (!snapshot) return null
  if (part.key === "sma50") return gap(snapshot.close, snapshot.sma50, -0.35, 0.35)
  if (part.key === "sma200") return gap(snapshot.close, snapshot.sma200, -0.5, 0.5)
  if (part.key === "return3m") return cappedReturn(snapshot.return3m)
  if (part.key === "return6m") return cappedReturn(snapshot.return6m)
  if (part.key === "rsi") return snapshot.rsi14 == null ? null : rsiHealth(snapshot.rsi14)
  return snapshot.rangePos
}

function rawValue(part: Part, snapshot: TechnicalSnapshot | null): number | null {
  if (!snapshot) return null
  if (part.key === "sma50") return snapshot.sma50 && snapshot.sma50 > 0 ? snapshot.close / snapshot.sma50 - 1 : null
  if (part.key === "sma200") return snapshot.sma200 && snapshot.sma200 > 0 ? snapshot.close / snapshot.sma200 - 1 : null
  if (part.key === "return3m") return snapshot.return3m
  if (part.key === "return6m") return snapshot.return6m
  if (part.key === "rsi") return snapshot.rsi14
  return snapshot.rangePos
}

function tone(rank: number) {
  if (rank >= 0.62) return "This helps the score."
  if (rank <= 0.38) return "This holds the score back."
  return "This sits near the middle of the industry."
}

function signed(value: number) {
  const text = pct(value * 100, 0)
  return value > 0 ? `+${text}` : text
}

function describe(part: Part, value: number, mid: number, rsiValue: number | null): string {
  if (part.key === "sma50" || part.key === "sma200") {
    const days = part.key === "sma50" ? "50-day" : "200-day"
    const side = value >= 0 ? "above" : "below"
    const midSide = mid >= 0 ? "above" : "below"
    return `Price is ${pct(Math.abs(value) * 100, 0)} ${side} the ${days} average. The industry median is ${pct(Math.abs(mid) * 100, 0)} ${midSide}.`
  }
  if (part.key === "return3m" || part.key === "return6m") {
    const label = part.key === "return3m" ? "Three-month" : "Six-month"
    return `${label} price change is ${signed(value)}, against an industry median of ${signed(mid)}.`
  }
  if (part.key === "rsi") {
    const band =
      rsiValue != null && rsiValue >= 50 && rsiValue <= 68
        ? "inside the steady-trend band"
        : rsiValue != null && rsiValue > 68
          ? "stretched, which does not get extra credit"
          : "below the steady-trend band"
    return `The 14-day RSI is ${pct(value, 0).replace("%", "")}, ${band}. The industry median is ${pct(mid, 0).replace("%", "")}.`
  }
  return `The close sits ${pct(value * 100, 0)} of the way from the year's low to the year's high. The industry median is ${pct(mid * 100, 0)}.`
}

function missingNotes(snapshot: TechnicalSnapshot | null): ScoreNote[] {
  if (!snapshot) {
    return [{ label: "Chart", detail: "No daily price history was available, so the technical score is left out." }]
  }
  const notes: ScoreNote[] = []
  if (snapshot.sma50 == null) {
    notes.push({ label: "50-day trend", detail: "The 50-day average is left out. This share does not have enough trading days." })
  }
  if (snapshot.sma200 == null) {
    notes.push({
      label: "200-day trend",
      detail: "The 200-day average is left out. The chart does not go back far enough for that average.",
    })
  }
  if (snapshot.return3m == null) {
    notes.push({ label: "Three-month return", detail: "The three-month return is left out. The listed history is shorter than that." })
  }
  return notes
}

export function scoreTechnicals(stocks: TechnicalInput[]): TechnicalScore[] {
  const series = new Map<string, number[]>()
  for (const part of PARTS) {
    series.set(
      part.key,
      stocks.map((stock) => partValue(part, stock.technical)).filter((value): value is number => value != null),
    )
  }
  const active = PARTS.filter((part) => (series.get(part.key)?.length ?? 0) >= 2)
  const weightTotal = active.reduce((sum, part) => sum + part.weight, 0)

  const scored = stocks.map((stock) => {
    if (!stock.technical || weightTotal === 0) return { stock, score: null as number | null, ranks: [] as Array<{ part: Part; rank: number }> }
    let used = 0
    let total = 0
    const ranks: Array<{ part: Part; rank: number }> = []
    for (const part of active) {
      const value = partValue(part, stock.technical)
      const all = series.get(part.key) ?? []
      if (value == null || all.length < 2) continue
      const rank = percentileRank(value, all, true)
      used += part.weight
      total += rank * part.weight
      ranks.push({ part, rank })
    }
    if (used <= 0 || ranks.length < 2) return { stock, score: null, ranks }
    return { stock, score: Math.round((total / used) * 100), ranks }
  })

  const ranked = [...scored].sort((a, b) => {
    if (a.score == null && b.score == null) return a.stock.name.localeCompare(b.stock.name)
    if (a.score == null) return 1
    if (b.score == null) return -1
    if (a.score !== b.score) return b.score - a.score
    return a.stock.name.localeCompare(b.stock.name)
  })

  return ranked.map((item, index) => {
    const band = bandFor(item.score)
    const notes = item.ranks
      .map((entry) => {
        const value = rawValue(entry.part, item.stock.technical)
        const mid = median(stocks.map((peer) => rawValue(entry.part, peer.technical)).filter((item): item is number => item != null))
        if (value == null || mid == null) return null
        return {
          label: entry.part.label,
          detail: `${describe(entry.part, value, mid, item.stock.technical?.rsi14 ?? null)} ${tone(entry.rank)}`,
        }
      })
      .filter((note): note is ScoreNote => note != null)
    if (item.score != null) notes.push(...missingNotes(item.stock.technical).filter((note) => note.label !== "Chart"))
    else notes.push(...missingNotes(item.stock.technical))
    return {
      symbol: item.stock.symbol,
      name: item.stock.name,
      sector: item.stock.sector,
      score: item.score,
      bandId: band.id,
      bandLabel: band.label,
      rank: item.score == null ? stocks.length : index + 1,
      peerCount: stocks.length,
      notes,
    }
  })
}
