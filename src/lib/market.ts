import universeJson from "@/data/universe.json"
import snapshotJson from "@/data/snapshot.json"
import { median, scoreSector } from "@/lib/score"
import type { Lens, RawStock, ScoredStock, SectorMeta } from "@/lib/types"

type Snapshot = {
  asOf: string
  sources: string[]
  stocks: RawStock[]
  errors: { symbol: string; sector: string; reason: string }[]
}

type Universe = {
  sectors: SectorMeta[]
  notes: Record<string, string>
}

const universe = universeJson as Universe
const snapshot = snapshotJson as Snapshot

export type SectorDesk = SectorMeta & {
  stocks: ScoredStock[]
  leader: ScoredStock | null
  medianRoe: number | null
  medianPe: number | null
}

export type Market = {
  asOf: string
  sources: string[]
  errors: Snapshot["errors"]
  sectors: SectorDesk[]
  stocks: ScoredStock[]
}

export function getMarket(): Market {
  const sectors = universe.sectors.map((sector) => {
    const raw = snapshot.stocks
      .filter((stock) => stock.sectorSlug === sector.slug)
      .map((stock) => ({ ...stock, note: universe.notes[stock.symbol] ?? stock.note ?? null }))
    const stocks = scoreSector(raw, sector.lens as Lens, sector.name)
    return {
      ...sector,
      lens: sector.lens as Lens,
      stocks,
      leader: stocks.find((stock) => stock.score != null) ?? stocks[0] ?? null,
      medianRoe: median(stocks.map((stock) => stock.roe)),
      medianPe: median(stocks.map((stock) => (stock.pe != null && stock.pe > 0 ? stock.pe : null))),
    }
  })

  return {
    asOf: snapshot.asOf,
    sources: snapshot.sources,
    errors: snapshot.errors ?? [],
    sectors,
    stocks: sectors.flatMap((sector) => sector.stocks),
  }
}

export function getSector(slug: string): SectorDesk | null {
  return getMarket().sectors.find((sector) => sector.slug === slug) ?? null
}

export function getStock(symbol: string): { stock: ScoredStock; sector: SectorDesk } | null {
  for (const sector of getMarket().sectors) {
    const stock = sector.stocks.find((item) => item.symbol.toLowerCase() === symbol.toLowerCase())
    if (stock) return { stock, sector }
  }
  return null
}
