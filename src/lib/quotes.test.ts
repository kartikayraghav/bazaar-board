import assert from "node:assert/strict"
import test from "node:test"
import { parseSpark } from "./quotes"
import { nseSession } from "./session"

test("parseSpark reads the live NSE quote fields", () => {
  const quotes = parseSpark({
    spark: {
      result: [
        {
          symbol: "TCS.NS",
          response: [
            {
              meta: {
                symbol: "TCS.NS",
                regularMarketPrice: 2490.7,
                regularMarketChangePercent: -1.253,
                regularMarketDayHigh: 2553.7,
                regularMarketDayLow: 2490,
                regularMarketVolume: 1644267,
                regularMarketTime: 1796281481,
              },
            },
          ],
        },
        { symbol: "MISSING.NS", response: [{ meta: { symbol: "MISSING.NS" } }] },
      ],
    },
  })
  assert.deepEqual(quotes.TCS, {
    price: 2490.7,
    changePct: -1.253,
    dayHigh: 2553.7,
    dayLow: 2490,
    volume: 1644267,
    time: 1796281481,
  })
  assert.equal(quotes.MISSING, undefined)
})

test("NSE session follows the India cash-market clock", () => {
  assert.equal(nseSession(new Date("2026-12-03T07:02:00Z")), "open")
  assert.equal(nseSession(new Date("2026-12-03T02:00:00Z")), "closed")
  assert.equal(nseSession(new Date("2026-12-03T11:00:00Z")), "closed")
  assert.equal(nseSession(new Date("2026-12-05T07:00:00Z")), "closed")
})
