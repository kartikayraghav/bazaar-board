import { ordinal, pct } from "@/lib/format"
import { bandFor, median, percentileRank } from "@/lib/score"
import type { BandId } from "@/lib/types"

export type RatioRow = {
  pe: number | null
  marketCapCr: number | null
  dividendYield: number | null
  profitVar: number | null
  salesVar: number | null
  roce: number | null
}

export type ScoreInput = {
  symbol: string
  name: string
  sector: string
  ratios: RatioRow | null
}

export type FundamentalNote = {
  label: string
  detail: string
}

export type IndustryScore = {
  symbol: string
  name: string
  sector: string
  score: number | null
  bandId: BandId
  bandLabel: string
  rank: number
  peerCount: number
  line: string
  reasons: string[]
  notes: FundamentalNote[]
}

type Part = {
  key: "roce" | "profitVar" | "salesVar" | "pe" | "dividendYield"
  weight: number
  higherBetter: boolean
  label: string
}

const OPERATING: Part[] = [
  { key: "roce", weight: 0.3, higherBetter: true, label: "Return on capital" },
  { key: "profitVar", weight: 0.24, higherBetter: true, label: "Quarterly profit change" },
  { key: "salesVar", weight: 0.18, higherBetter: true, label: "Quarterly sales change" },
  { key: "pe", weight: 0.18, higherBetter: false, label: "Earnings multiple" },
  { key: "dividendYield", weight: 0.1, higherBetter: true, label: "Dividend yield" },
]

const FINANCIAL: Part[] = [
  { key: "profitVar", weight: 0.34, higherBetter: true, label: "Quarterly profit change" },
  { key: "salesVar", weight: 0.22, higherBetter: true, label: "Quarterly sales change" },
  { key: "pe", weight: 0.28, higherBetter: false, label: "Earnings multiple" },
  { key: "dividendYield", weight: 0.16, higherBetter: true, label: "Dividend yield" },
]

function finite(value: number | null | undefined): number | null {
  return value != null && Number.isFinite(value) ? value : null
}

function capped(value: number | null, low: number, high: number): number | null {
  const number = finite(value)
  if (number == null) return null
  return Math.min(high, Math.max(low, number))
}

/** A one-quarter spike makes the earnings multiple look cheap. Leave it out. */
function earningsMultiple(ratios: RatioRow): number | null {
  const pe = finite(ratios.pe)
  if (pe == null || pe <= 0 || pe > 250) return null
  const spiked =
    (ratios.profitVar != null && Math.abs(ratios.profitVar) > 100) ||
    (ratios.salesVar != null && Math.abs(ratios.salesVar) > 100) ||
    (ratios.roce != null && ratios.roce > 80)
  return spiked ? null : pe
}

function partValue(part: Part, ratios: RatioRow | null): number | null {
  if (!ratios) return null
  if (part.key === "roce") return capped(ratios.roce, -40, 50)
  if (part.key === "profitVar") return capped(ratios.profitVar, -50, 60)
  if (part.key === "salesVar") return capped(ratios.salesVar, -50, 60)
  if (part.key === "pe") return earningsMultiple(ratios)
  const yieldValue = finite(ratios.dividendYield)
  return yieldValue != null && yieldValue >= 0 ? yieldValue : null
}

function rawValue(part: Part, ratios: RatioRow | null): number | null {
  if (!ratios) return null
  return finite(ratios[part.key])
}

function tone(rank: number) {
  if (rank >= 0.62) return "This helps the score."
  if (rank <= 0.38) return "This holds the score back."
  return "This sits near the middle of the industry."
}

function describe(part: Part, value: number, mid: number): string {
  if (part.key === "pe") {
    return `The earnings multiple is ${value.toFixed(1)}, against a sector median of ${mid.toFixed(1)}.`
  }
  if (part.key === "dividendYield") {
    return `Dividend yield is ${pct(value, 2)}, against a sector median of ${pct(mid, 2)}.`
  }
  return `${part.label} is ${pct(value, 0)}, against a sector median of ${pct(mid, 0)}.`
}

export function scoreIndustry(stocks: ScoreInput[], financial: boolean): IndustryScore[] {
  const parts = financial ? FINANCIAL : OPERATING
  const series = new Map<string, number[]>()
  for (const part of parts) {
    series.set(
      part.key,
      stocks
        .map((stock) => partValue(part, stock.ratios))
        .filter((value): value is number => value != null),
    )
  }
  const active = parts.filter((part) => (series.get(part.key)?.length ?? 0) >= 2)
  const weightTotal = active.reduce((sum, part) => sum + part.weight, 0)

  const scored = stocks.map((stock) => {
    if (!stock.ratios || weightTotal === 0) {
      return { stock, score: null as number | null, ranks: [] as Array<{ part: Part; rank: number }> }
    }
    let used = 0
    let total = 0
    const ranks: Array<{ part: Part; rank: number }> = []
    for (const part of active) {
      const value = partValue(part, stock.ratios)
      const all = series.get(part.key) ?? []
      if (value == null || all.length < 2) continue
      const rank = percentileRank(value, all, part.higherBetter)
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
    const peers = stocks
    const noted = [...item.ranks].sort((a, b) => b.rank - a.rank)
    const notes = noted
      .map((entry) => {
        const value = rawValue(entry.part, item.stock.ratios)
        const mid = median(
          peers.map((peer) => rawValue(entry.part, peer.ratios)).filter((value): value is number => {
            if (entry.part.key === "pe") return value != null && value > 0
            return value != null
          }),
        )
        if (value == null || mid == null) return null
        return { label: entry.part.label, detail: `${describe(entry.part, value, mid)} ${tone(entry.rank)}` }
      })
      .filter((note): note is FundamentalNote => note != null)
    const ratios = item.stock.ratios
    const usedPe = item.ranks.some((entry) => entry.part.key === "pe")
    if (ratios && !usedPe && ratios.pe != null) {
      notes.push({
        label: "Earnings multiple",
        detail:
          ratios.pe <= 0
            ? "The earnings multiple is left out. A loss-making multiple is not treated as cheap."
            : "The earnings multiple is left out. The latest quarter moves too far to treat that multiple as a normal price.",
      })
    }
    const reasons = notes
      .filter((note) => note.detail.includes("This helps the score."))
      .slice(0, 2)
      .map((note) => note.detail.replace(/ This helps the score\.$/, ""))
    const line =
      item.score == null
        ? `${item.stock.name} is missing too many ratios to score against ${item.stock.sector}.`
        : band.id === "stands-out"
          ? `${item.stock.name} stands out in ${item.stock.sector}.`
          : `${item.stock.name} is ${ordinal(index + 1)} of ${stocks.length} in ${item.stock.sector}.`
    return {
      symbol: item.stock.symbol,
      name: item.stock.name,
      sector: item.stock.sector,
      score: item.score,
      bandId: band.id,
      bandLabel: band.label,
      rank: item.score == null ? stocks.length : index + 1,
      peerCount: stocks.length,
      line,
      reasons,
      notes,
    }
  })
}
