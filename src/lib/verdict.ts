import { bandFor } from "@/lib/score"
import type { FundamentalNote, IndustryScore } from "@/lib/screen-score"
import type { ScoreNote, TechnicalScore } from "@/lib/technical"
import type { BandId } from "@/lib/types"

export type Verdict = {
  symbol: string
  name: string
  sector: string
  score: number | null
  bandId: BandId
  bandLabel: string
  rank: number
  peerCount: number
  summary: string
  fundamentalScore: number | null
  technicalScore: number | null
  fundamentalNotes: FundamentalNote[]
  technicalNotes: ScoreNote[]
}

function clean(detail: string) {
  return detail.replace(/ This (helps the score|holds the score back|sits near the middle of the industry)\.$/, "")
}

function matching(notes: Array<{ detail: string }>, phrase: string, limit: number) {
  return notes
    .filter((note) => note.detail.includes(phrase))
    .slice(0, limit)
    .map((note) => clean(note.detail))
}

export function summarizeVerdict(
  name: string,
  sector: string,
  score: number | null,
  fundamentalScore: number | null,
  technicalScore: number | null,
  fundamentalNotes: FundamentalNote[],
  technicalNotes: ScoreNote[],
) {
  if (score == null) {
    return `${name} is not scored against ${sector}. The published ratios and the daily price history are both too thin.`
  }
  const sentences = [`${name} scores ${score} out of 100 against the other shares in ${sector}.`]
  if (fundamentalScore != null && technicalScore != null) {
    sentences.push(
      `Fundamentals are ${fundamentalScore} and make up 60% of that. The chart is ${technicalScore} and makes up the other 40%.`,
    )
  } else if (fundamentalScore != null) {
    sentences.push(
      `Fundamentals are ${fundamentalScore}. The chart is missing, so that 40% is counted as 50, the middle, rather than ignored.`,
    )
  } else {
    sentences.push(
      `The chart is ${technicalScore}. Fundamentals are missing, so that 60% is counted as 50, the middle, rather than ignored.`,
    )
  }
  const helps = [...matching(fundamentalNotes, "helps the score", 2), ...matching(technicalNotes, "helps the score", 2)]
  const hurts = [
    ...matching(fundamentalNotes, "holds the score back", 2),
    ...matching(technicalNotes, "holds the score back", 2),
  ]
  if (helps.length) sentences.push(`In its favour: ${helps.join(" ")}`)
  if (hurts.length) sentences.push(`Against it: ${hurts.join(" ")}`)
  return sentences.join(" ")
}

export function blendSector(fundamentals: IndustryScore[], technicals: TechnicalScore[]): Verdict[] {
  const technicalBySymbol = new Map(technicals.map((item) => [item.symbol, item]))
  const blended = fundamentals.map((fundamental) => {
    const technical = technicalBySymbol.get(fundamental.symbol)
    const fundamentalScore = fundamental.score
    const technicalScore = technical?.score ?? null
    const score =
      fundamentalScore != null && technicalScore != null
        ? Math.round(fundamentalScore * 0.6 + technicalScore * 0.4)
        : fundamentalScore != null
          ? Math.round(fundamentalScore * 0.6 + 20)
          : technicalScore != null
            ? Math.round(50 * 0.6 + technicalScore * 0.4)
            : null
    const band = bandFor(score)
    const fundamentalNotes = fundamental.notes
    const technicalNotes = technical?.notes ?? []
    return {
      symbol: fundamental.symbol,
      name: fundamental.name,
      sector: fundamental.sector,
      score,
      bandId: band.id,
      bandLabel: band.label,
      summary: summarizeVerdict(
        fundamental.name,
        fundamental.sector,
        score,
        fundamentalScore,
        technicalScore,
        fundamentalNotes,
        technicalNotes,
      ),
      fundamentalScore,
      technicalScore,
      fundamentalNotes,
      technicalNotes,
    }
  })

  blended.sort((a, b) => {
    if (a.score == null && b.score == null) return a.name.localeCompare(b.name)
    if (a.score == null) return 1
    if (b.score == null) return -1
    if (a.score !== b.score) return b.score - a.score
    return a.name.localeCompare(b.name)
  })

  return blended.map((item, index) => ({
    ...item,
    rank: item.score == null ? blended.length : index + 1,
    peerCount: blended.length,
  }))
}
