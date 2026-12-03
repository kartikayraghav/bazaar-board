import assert from "node:assert/strict"
import test from "node:test"
import { getListing, getListings } from "./listings"

test("the NSE list covers the exchange and keeps industries attached", () => {
  const listings = getListings()
  assert.ok(listings.equityCount > 2500)
  assert.equal(listings.stocks.length, listings.equityCount)
  assert.equal(new Set(listings.stocks.map((stock) => stock.symbol)).size, listings.stocks.length)
  assert.equal(
    listings.sectors.reduce((sum, sector) => sum + sector.count, 0),
    listings.stocks.length,
  )
  assert.ok(listings.classified > 2500)
  assert.equal(getListing("tcs")?.sector, "Information Technology")
  assert.equal(getListing("RELIANCE")?.sector, "Oil Gas & Consumable Fuels")
  assert.equal(getListing("HDFCBANK")?.series, "EQ")
  assert.equal(getListing("NOT-A-SHARE"), null)
  assert.equal(getListing("ADANIGREEN")?.sector, "Renewable energy")
  assert.equal(getListing("NTPC")?.sector, "Power")
  const healthcare = listings.sectors.find((sector) => sector.slug === "healthcare")
  const renewable = listings.sectors.find((sector) => sector.slug === "renewable-energy")
  assert.ok(healthcare && healthcare.count > 150)
  assert.ok(renewable && renewable.count > 20)
})
