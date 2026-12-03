import listingsJson from "@/data/listings.json"

export type Listing = {
  symbol: string
  name: string
  series: string
  sector: string
  sectorSlug: string
}

export type ListingSector = {
  slug: string
  name: string
  count: number
}

type ListingsFile = {
  asOf: string
  equityCount: number
  classified: number
  sources: string[]
  sectors: ListingSector[]
  stocks: Listing[]
}

const listings = listingsJson as ListingsFile
const bySymbol = new Map(listings.stocks.map((stock) => [stock.symbol.toUpperCase(), stock]))

export function getListings() {
  return listings
}

export function getListing(symbol: string): Listing | null {
  return bySymbol.get(symbol.toUpperCase()) ?? null
}

export function listingsInSector(slug: string): Listing[] {
  return listings.stocks.filter((stock) => stock.sectorSlug === slug)
}
