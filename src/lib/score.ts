import { METRICS } from "@/lib/metrics"
import type { Lens, PillarId, PillarScore, RawStock, ScoredStock } from "@/lib/types"
import { ordinal, pct } from "@/lib/format"

type Pillar = PillarId

type Component = {
  key: string
  pillar: Pillar
  weight: number
  higherBetter: boolean
  value: (stock: RawStock) => number | null
}

function positive(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null
  return value
}

function nonNegative(value: number | null): number | null {
  if (value == null || !Number.isFinite(value) || value < 0) return null
  return value
}

function coverageValue(stock: RawStock): number | null {
  if (stock.debtToEquity != null && stock.debtToEquity >= 0 && stock.debtToEquity < 0.05) {
    return 1_000_000
  }
  if (stock.interestCoverage != null && stock.interestCoverage > 0) return stock.interestCoverage
  return null
}

const OPERATING: Component[] = [
  { key: "roe", pillar: "quality", weight: 0.15, higherBetter: true, value: (s) => s.roe },
  { key: "roce", pillar: "quality", weight: 0.13, higherBetter: true, value: (s) => s.roce },
  { key: "npm", pillar: "quality", weight: 0.1, higherBetter: true, value: (s) => s.npm },
  { key: "salesCagr3y", pillar: "growth", weight: 0.11, higherBetter: true, value: (s) => s.salesCagr3y },
  { key: "profitCagr3y", pillar: "growth", weight: 0.13, higherBetter: true, value: (s) => s.profitCagr3y },
  { key: "debtToEquity", pillar: "balance", weight: 0.13, higherBetter: false, value: (s) => nonNegative(s.debtToEquity) },
  { key: "interestCoverage", pillar: "balance", weight: 0.05, higherBetter: true, value: coverageValue },
  { key: "pledgePct", pillar: "balance", weight: 0.05, higherBetter: false, value: (s) => nonNegative(s.pledgePct) },
  { key: "pe", pillar: "price", weight: 0.1, higherBetter: false, value: (s) => positive(s.pe) },
  { key: "dividendYield", pillar: "price", weight: 0.05, higherBetter: true, value: (s) => nonNegative(s.dividendYield) },
]

const BANK: Component[] = [
  { key: "roe", pillar: "quality", weight: 0.22, higherBetter: true, value: (s) => s.roe },
  { key: "roa", pillar: "quality", weight: 0.18, higherBetter: true, value: (s) => s.roa },
  { key: "profitCagr3y", pillar: "growth", weight: 0.14, higherBetter: true, value: (s) => s.profitCagr3y },
  { key: "salesCagr3y", pillar: "growth", weight: 0.1, higherBetter: true, value: (s) => s.salesCagr3y },
  { key: "pb", pillar: "price", weight: 0.14, higherBetter: false, value: (s) => positive(s.pb) },
  { key: "pe", pillar: "price", weight: 0.1, higherBetter: false, value: (s) => positive(s.pe) },
  { key: "dividendYield", pillar: "price", weight: 0.07, higherBetter: true, value: (s) => nonNegative(s.dividendYield) },
  { key: "pledgePct", pillar: "balance", weight: 0.05, higherBetter: false, value: (s) => nonNegative(s.pledgePct) },
]

const NBFC: Component[] = [
  { key: "roe", pillar: "quality", weight: 0.18, higherBetter: true, value: (s) => s.roe },
  { key: "roa", pillar: "quality", weight: 0.12, higherBetter: true, value: (s) => s.roa },
  { key: "financingMargin", pillar: "quality", weight: 0.1, higherBetter: true, value: (s) => s.financingMargin },
  { key: "profitCagr3y", pillar: "growth", weight: 0.14, higherBetter: true, value: (s) => s.profitCagr3y },
  { key: "salesCagr3y", pillar: "growth", weight: 0.1, higherBetter: true, value: (s) => s.salesCagr3y },
  { key: "debtToEquity", pillar: "balance", weight: 0.12, higherBetter: false, value: (s) => nonNegative(s.debtToEquity) },
  { key: "pe", pillar: "price", weight: 0.12, higherBetter: false, value: (s) => positive(s.pe) },
  { key: "pledgePct", pillar: "balance", weight: 0.07, higherBetter: false, value: (s) => nonNegative(s.pledgePct) },
  { key: "dividendYield", pillar: "price", weight: 0.05, higherBetter: true, value: (s) => nonNegative(s.dividendYield) },
]

export const LENS_COMPONENTS: Record<Lens, Component[]> = {
  operating: OPERATING,
  bank: BANK,
  nbfc: NBFC,
}

const PILLAR_LABEL: Record<Pillar, string> = {
  quality: "Quality",
  growth: "Growth",
  balance: "Balance sheet",
  price: "Price paid",
}

export function bandFor(score: number | null) {
  if (score == null) return { id: "unscored" as const, label: "Not scored" }
  if (score >= 70) return { id: "stands-out" as const, label: "Stands out" }
  if (score >= 56) return { id: "holds-up" as const, label: "Holds up" }
  if (score >= 42) return { id: "mixed" as const, label: "Mixed" }
  return { id: "lags" as const, label: "Lags peers" }
}

export function median(values: Array<number | null | undefined>): number | null {
  const sorted = values.filter((value): value is number => value != null && Number.isFinite(value)).sort((a, b) => a - b)
  if (!sorted.length) return null
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function percentileRank(value: number, all: number[], higherBetter: boolean): number {
  const series = all.filter((item) => Number.isFinite(item))
  if (series.length <= 1) return 0.5
  const below = series.filter((item) => item < value).length
  const equal = series.filter((item) => item === value).length
  const rank = (below + (equal - 1) / 2) / (series.length - 1)
  const clamped = Math.min(1, Math.max(0, rank))
  return higherBetter ? clamped : 1 - clamped
}

export function weightRows(lens: Lens) {
  return LENS_COMPONENTS[lens].map((component) => ({
    key: component.key,
    label: METRICS[component.key as keyof typeof METRICS]?.label ?? component.key,
    weight: Math.round(component.weight * 100),
    pillar: PILLAR_LABEL[component.pillar],
    direction: component.higherBetter ? "Higher is better" : "Lower is better",
  }))
}

function displayValue(stock: RawStock, key: string): number | null {
  const value = stock[key as keyof RawStock]
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function formatPair(key: string, value: number, mid: number): string {
  if (key === "debtToEquity") {
    return `Borrowings are ${value.toFixed(2)} times equity, against a sector median of ${mid.toFixed(2)}.`
  }
  if (key === "pe") {
    return `The earnings multiple is ${value.toFixed(1)}, against a sector median of ${mid.toFixed(1)}.`
  }
  if (key === "pb") {
    return `Price to book is ${value.toFixed(2)}, against a sector median of ${mid.toFixed(2)}.`
  }
  if (key === "interestCoverage") {
    return `Operating profit covers interest ${value.toFixed(1)} times, against a sector median of ${mid.toFixed(1)}.`
  }
  if (key === "roe") return `Return on equity is ${pct(value)}, against a sector median of ${pct(mid)}.`
  if (key === "roce") return `Return on capital is ${pct(value)}, against a sector median of ${pct(mid)}.`
  if (key === "roa") return `Return on assets is ${pct(value, 2)}, against a sector median of ${pct(mid, 2)}.`
  if (key === "npm") return `Net margin is ${pct(value)}, against a sector median of ${pct(mid)}.`
  if (key === "salesCagr3y") {
    return `Sales have compounded at ${pct(value, 0)} over three years, against a median of ${pct(mid, 0)}.`
  }
  if (key === "profitCagr3y") {
    return `Profit has compounded at ${pct(value, 0)} over three years, against a median of ${pct(mid, 0)}.`
  }
  if (key === "dividendYield") return `Dividend yield is ${pct(value, 2)}, against a sector median of ${pct(mid, 2)}.`
  if (key === "pledgePct") return `Promoter pledge is ${pct(value)}, against a sector median of ${pct(mid)}.`
  if (key === "financingMargin") return `Financing margin is ${pct(value, 0)}, against a sector median of ${pct(mid, 0)}.`
  return `${key} is ${value}, against a median of ${mid}.`
}

function informative(stock: RawStock, key: string, peers: RawStock[]): boolean {
  const value = displayValue(stock, key)
  const mid = median(peers.map((peer) => displayValue(peer, key)))
  if (value == null || mid == null) return true
  if (key === "debtToEquity" && value < 0.35 && mid < 0.35) return false
  if (key === "interestCoverage" && value >= 8 && mid >= 8) return false
  if (key === "pledgePct" && value < 1 && mid < 1) return false
  return true
}

function sentence(stock: RawStock, key: string, peers: RawStock[]): string | null {
  if (key === "interestCoverage" && stock.debtToEquity != null && stock.debtToEquity >= 0 && stock.debtToEquity < 0.05) {
    return "Borrowings are small enough that interest is not a strain."
  }
  const value = displayValue(stock, key)
  const mid = median(peers.map((peer) => displayValue(peer, key)).filter((item) => {
    if (key === "pe" || key === "pb") return item != null && item > 0
    return item != null
  }))
  if (value == null || mid == null) return null
  return formatPair(key, value, mid)
}

export function distortedProfit(stock: RawStock): boolean {
  const profits = stock.history.map((point) => point.profit).filter((value): value is number => value != null)
  if (profits.length < 4) return false
  const latest = profits[profits.length - 1]
  const previous = profits.slice(-4, -1)
  if (previous.length < 3) return false
  if (latest > 0 && previous.every((value) => value < 0)) return true
  const mid = median(previous.filter((value) => value > 0))
  return latest > 0 && mid != null && latest > mid * 4
}

function forScoring(stock: RawStock): RawStock {
  if (!distortedProfit(stock)) return stock
  return {
    ...stock,
    npm: null,
    opm: null,
    profitCagr3y: null,
    roa: null,
    roce: null,
    financingMargin: null,
  }
}

function flagsFor(stock: RawStock): { flags: string[]; suppress: Set<string> } {
  const flags: string[] = []
  const suppress = new Set<string>()
  if (stock.pledgePct != null && stock.pledgePct >= 10) {
    flags.push(`Promoters have pledged ${pct(stock.pledgePct)} of the share capital.`)
    suppress.add("pledgePct")
  }
  if (stock.equity != null && stock.equity <= 0) {
    flags.push("Reported equity is zero or negative.")
    suppress.add("debtToEquity")
  }
  if ((stock.profitLatest != null && stock.profitLatest < 0) || (stock.pe != null && stock.pe < 0)) {
    flags.push("The latest reported year was a loss, so an earnings multiple is not a useful price.")
    suppress.add("pe")
  }
  if (stock.lens === "operating" && stock.debtToEquity != null && stock.debtToEquity > 1.5) {
    flags.push("Borrowings are more than one and a half times equity.")
  }
  if (stock.lens === "operating" && stock.interestCoverage != null && stock.interestCoverage < 2) {
    flags.push("Operating profit covers interest less than twice.")
  }
  if (stock.roe != null && stock.roe < 8) {
    flags.push("Return on equity is under 8%.")
  }
  if (stock.roe != null && stock.roe > 100) {
    flags.push("Return on equity above 100% usually means very little equity is left after dividends. Read it beside the margin.")
  } else if (stock.roe != null && stock.roe > 60 && (stock.debtToEquity == null || stock.debtToEquity < 0.2)) {
    flags.push("Return on equity this high, with little debt, often means most earnings are paid out and little equity is retained.")
  }
  if (stock.profitCagr3y != null && stock.profitCagr3y > 75) {
    flags.push("Three-year profit growth above 75% usually starts from a weak base. The yearly chart shows whether it can last.")
  }
  if (stock.pe != null && stock.pe > 45 && (stock.profitCagr3y == null || stock.profitCagr3y < 15)) {
    flags.push("The earnings multiple is rich for this pace of profit growth.")
  }
  if (distortedProfit(stock)) {
    flags.push("The latest profit breaks from several weaker years, so margin and profit growth are left out of the score.")
  }
  if (
    stock.lens === "operating" &&
    stock.roe != null &&
    stock.roce != null &&
    stock.roe > 40 &&
    stock.roce < 15 &&
    stock.roe > stock.roce * 3
  ) {
    flags.push("Return on equity is far above return on capital. That can be a small or reshaped equity base, not a sudden jump in the business.")
  }
  return { flags, suppress }
}

function leadFor(name: string, sectorName: string, rank: number, count: number, score: number | null): string {
  if (score == null) return `${name} is missing too many figures to rank in ${sectorName}.`
  if (rank === 1 && score >= 70) return `${name} is the strongest fundamental read in ${sectorName}.`
  if (rank === 1 && score >= 56) return `${name} ranks first in ${sectorName}, on a solid rather than spectacular score.`
  if (rank === 1) return `${name} ranks first in ${sectorName}, and the set itself looks ordinary.`
  return `${name} comes ${ordinal(rank)} of ${count} in ${sectorName}.`
}

export function scoreSector(stocks: RawStock[], lens: Lens, sectorName: string): ScoredStock[] {
  const components = LENS_COMPONENTS[lens]
  const series = new Map<string, number[]>()
  for (const component of components) {
    series.set(
      component.key,
      stocks
        .map((stock) => component.value(stock))
        .filter((value): value is number => value != null && Number.isFinite(value)),
    )
  }

  const drafted = stocks.map((stock) => {
    const basis = forScoring(stock)
    let weighted = 0
    let weightSum = 0
    const parts: Array<{ key: string; percentile: number; pillar: Pillar; weight: number }> = []
    const pillarTotals = new Map<Pillar, { weighted: number; weight: number }>()

    for (const component of components) {
      const value = component.value(basis)
      const all = series.get(component.key) ?? []
      if (value == null || !Number.isFinite(value) || all.length < 2) continue
      const rank = percentileRank(value, all, component.higherBetter)
      weighted += rank * component.weight
      weightSum += component.weight
      parts.push({ key: component.key, percentile: rank, pillar: component.pillar, weight: component.weight })
      const bucket = pillarTotals.get(component.pillar) ?? { weighted: 0, weight: 0 }
      bucket.weighted += rank * component.weight
      bucket.weight += component.weight
      pillarTotals.set(component.pillar, bucket)
    }

    const score = weightSum === 0 ? null : Math.round((weighted / weightSum) * 100)
    const pillars: PillarScore[] = (["quality", "growth", "balance", "price"] as Pillar[])
      .filter((id) => pillarTotals.has(id))
      .map((id) => {
        const bucket = pillarTotals.get(id)!
        return { id, label: PILLAR_LABEL[id], score: Math.round((bucket.weighted / bucket.weight) * 100) }
      })

    return { stock, score, parts, pillars }
  })

  drafted.sort((a, b) => {
    if (a.score == null && b.score == null) return a.stock.name.localeCompare(b.stock.name)
    if (a.score == null) return 1
    if (b.score == null) return -1
    if (b.score !== a.score) return b.score - a.score
    return (b.stock.roe ?? -999) - (a.stock.roe ?? -999)
  })

  return drafted.map((item, index) => {
    const { flags, suppress } = flagsFor(item.stock)
    const ordered = item.parts.filter((part) => !suppress.has(part.key))
    const reasons = ordered
      .filter((part) => part.percentile >= 0.62 && informative(item.stock, part.key, stocks))
      .sort((a, b) => b.percentile - a.percentile)
      .slice(0, 3)
      .map((part) => sentence(item.stock, part.key, stocks))
      .filter((line): line is string => Boolean(line))
    const cautions = ordered
      .filter((part) => part.percentile <= 0.38 && informative(item.stock, part.key, stocks))
      .sort((a, b) => a.percentile - b.percentile)
      .slice(0, 2)
      .map((part) => sentence(item.stock, part.key, stocks))
      .filter((line): line is string => Boolean(line))

    const rank = index + 1
    return {
      ...item.stock,
      score: item.score,
      band: bandFor(item.score),
      rank,
      peerCount: stocks.length,
      lead: leadFor(item.stock.name, sectorName, rank, stocks.length, item.score),
      reasons,
      cautions,
      flags,
      pillars: item.pillars,
      distorted: distortedProfit(item.stock),
    }
  })
}
