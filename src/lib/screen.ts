import ratiosJson from "@/data/ratios.json"
import technicalsJson from "@/data/technicals.json"
import { getListings, type Listing } from "@/lib/listings"
import { scoreIndustry, type IndustryScore, type RatioRow } from "@/lib/screen-score"
import { scoreTechnicals, type TechnicalSnapshot } from "@/lib/technical"
import { blendSector, type Verdict } from "@/lib/verdict"

type RatiosFile = {
  asOf: string
  source: string
  count: number
  stocks: Record<string, RatioRow>
}

type TechnicalsFile = {
  asOf: string
  source: string
  count: number
  stocks: Record<string, TechnicalSnapshot>
}

const ratios = ratiosJson as RatiosFile
const technicals = technicalsJson as TechnicalsFile

const groups = new Map<string, Listing[]>()
for (const stock of getListings().stocks) {
  const list = groups.get(stock.sectorSlug) ?? []
  list.push(stock)
  groups.set(stock.sectorSlug, list)
}

const bySector = new Map<string, IndustryScore[]>()
const bySymbol = new Map<string, IndustryScore>()
const verdictBySector = new Map<string, Verdict[]>()
const verdictBySymbol = new Map<string, Verdict>()

for (const [slug, stocks] of groups) {
  const fundamental = scoreIndustry(
    stocks.map((stock) => ({
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      ratios: ratios.stocks[stock.symbol] ?? null,
    })),
    slug === "financial-services",
  )
  const technical = scoreTechnicals(
    stocks.map((stock) => ({
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      technical: technicals.stocks[stock.symbol] ?? null,
    })),
  )
  const verdicts = blendSector(fundamental, technical)
  bySector.set(slug, fundamental)
  verdictBySector.set(slug, verdicts)
  for (const item of fundamental) bySymbol.set(item.symbol, item)
  for (const item of verdicts) verdictBySymbol.set(item.symbol, item)
}

export function ratioAsOf() {
  return ratios.asOf
}

export function technicalAsOf() {
  return technicals.asOf
}

export function getIndustryScore(symbol: string): IndustryScore | null {
  return bySymbol.get(symbol.toUpperCase()) ?? null
}

export function getSectorScores(slug: string): IndustryScore[] {
  return bySector.get(slug) ?? []
}

export function getVerdict(symbol: string): Verdict | null {
  return verdictBySymbol.get(symbol.toUpperCase()) ?? null
}

export function getSectorVerdicts(slug: string): Verdict[] {
  return verdictBySector.get(slug) ?? []
}
