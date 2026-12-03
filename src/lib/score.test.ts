import assert from "node:assert/strict"
import test from "node:test"
import { percentileRank, scoreSector } from "./score"
import type { RawStock } from "./types"

function stock(overrides: Partial<RawStock> & Pick<RawStock, "symbol" | "name">): RawStock {
  return {
    sectorSlug: "test",
    lens: "operating",
    note: null,
    description: null,
    statement: "consolidated",
    screenerUrl: "https://www.screener.in/",
    price: 100,
    changePct: 0,
    weekHigh: 120,
    weekLow: 80,
    marketCapCr: 10000,
    pe: 20,
    pb: 3,
    bookValue: 33,
    dividendYield: 1,
    roce: 20,
    roe: 18,
    roa: 8,
    opm: 18,
    npm: 12,
    financingMargin: null,
    interestCoverage: 8,
    debtToEquity: 0.4,
    equity: 1000,
    salesCagr3y: 10,
    profitCagr3y: 12,
    promoterPct: 50,
    pledgePct: 0,
    revenueLatest: 1000,
    profitLatest: 120,
    yearLabel: "Mar 2026",
    history: [],
    ...overrides,
  }
}

test("a higher return on equity ranks first when the rest matches", () => {
  const scored = scoreSector(
    [
      stock({ symbol: "LOW", name: "Low Return", roe: 12 }),
      stock({ symbol: "HIGH", name: "High Return", roe: 32 }),
    ],
    "operating",
    "Test sector",
  )
  assert.equal(scored[0].symbol, "HIGH")
  assert.ok((scored[0].score ?? 0) > (scored[1].score ?? 0))
  assert.match(scored[0].lead, /strongest fundamental read|ranks first/)
  assert.ok(scored[0].reasons.some((reason) => reason.includes("Return on equity")))
})

test("a loss-making multiple is not treated as cheap", () => {
  const scored = scoreSector(
    [
      stock({ symbol: "LOSS", name: "Loss Maker", pe: -4, profitLatest: -10 }),
      stock({ symbol: "DEAR", name: "Dear", pe: 40 }),
      stock({ symbol: "FAIR", name: "Fair", pe: 12 }),
    ],
    "operating",
    "Test sector",
  )
  const loss = scored.find((item) => item.symbol === "LOSS")
  const fair = scored.find((item) => item.symbol === "FAIR")
  assert.ok(loss)
  assert.ok(fair)
  assert.ok(loss.flags.some((flag) => flag.includes("loss")))
  assert.ok((fair.score ?? 0) > (scored.find((item) => item.symbol === "DEAR")?.score ?? 0))
})

test("banks are not punished for a large borrowings figure", () => {
  const base = stock({
    symbol: "BASE",
    name: "Base Bank",
    lens: "bank",
    roa: 1.6,
    roce: null,
    npm: null,
    financingMargin: null,
  })
  const scored = scoreSector(
    [
      stock({ ...base, symbol: "LIGHT", name: "Light", debtToEquity: 0.2 }),
      stock({ ...base, symbol: "HEAVY", name: "Heavy", debtToEquity: 8 }),
    ],
    "bank",
    "Banks",
  )
  assert.equal(scored[0].score, scored[1].score)
})

test("little debt scores as easy interest cover", () => {
  const scored = scoreSector(
    [
      stock({ symbol: "FREE", name: "Debt Free", debtToEquity: 0.01, interestCoverage: null }),
      stock({ symbol: "TIGHT", name: "Tight Cover", debtToEquity: 1.2, interestCoverage: 1.2 }),
    ],
    "operating",
    "Test sector",
  )
  assert.equal(scored[0].symbol, "FREE")
  assert.ok(scored[0].reasons.some((reason) => reason.toLowerCase().includes("borrowing")))
})

test("a one-off profit after years of losses is not treated as a high-quality margin", () => {
  const history = [2021, 2022, 2023, 2024, 2025, 2026].map((year, index) => ({
    year: `FY${year}`,
    revenue: 40000,
    profit: index === 5 ? 30000 : -20000,
  }))
  const scored = scoreSector(
    [
      stock({ symbol: "SPIKE", name: "Spike", history, npm: 70, profitCagr3y: 80, profitLatest: 30000 }),
      stock({ symbol: "STEADY", name: "Steady", npm: 18, profitCagr3y: 12 }),
    ],
    "operating",
    "Test sector",
  )
  const spike = scored.find((item) => item.symbol === "SPIKE")
  assert.ok(spike)
  assert.equal(spike.distorted, true)
  assert.ok(spike.flags.some((flag) => flag.includes("weaker years")))
  assert.ok(!spike.reasons.some((reason) => reason.includes("Net margin")))
})

test("percentile rank puts the best value at the top", () => {
  assert.equal(percentileRank(30, [10, 20, 30], true), 1)
  assert.equal(percentileRank(10, [10, 20, 30], true), 0)
  assert.equal(percentileRank(10, [10, 20, 30], false), 1)
})
