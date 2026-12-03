export type Lens = "operating" | "bank" | "nbfc"

export type HistoryPoint = {
  year: string
  revenue: number | null
  profit: number | null
}

export type RawStock = {
  symbol: string
  name: string
  sectorSlug: string
  lens: Lens
  note: string | null
  description: string | null
  statement: "consolidated" | "standalone"
  screenerUrl: string
  price: number | null
  changePct: number | null
  weekHigh: number | null
  weekLow: number | null
  marketCapCr: number | null
  pe: number | null
  pb: number | null
  bookValue: number | null
  dividendYield: number | null
  roce: number | null
  roe: number | null
  roa: number | null
  opm: number | null
  npm: number | null
  financingMargin: number | null
  interestCoverage: number | null
  debtToEquity: number | null
  equity: number | null
  salesCagr3y: number | null
  profitCagr3y: number | null
  promoterPct: number | null
  pledgePct: number | null
  revenueLatest: number | null
  profitLatest: number | null
  yearLabel: string | null
  history: HistoryPoint[]
}

export type BandId = "stands-out" | "holds-up" | "mixed" | "lags" | "unscored"

export type Band = {
  id: BandId
  label: string
}

export type PillarId = "quality" | "growth" | "balance" | "price"

export type PillarScore = {
  id: PillarId
  label: string
  score: number
}

export type ScoredStock = RawStock & {
  score: number | null
  band: Band
  rank: number
  peerCount: number
  lead: string
  reasons: string[]
  cautions: string[]
  flags: string[]
  pillars: PillarScore[]
  distorted: boolean
}

export type SectorMeta = {
  slug: string
  name: string
  lens: Lens
  kicker: string
  summary: string
  symbols: string[]
}
