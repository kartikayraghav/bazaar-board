import assert from "node:assert/strict"
import test from "node:test"
import { scoreIndustry, type ScoreInput } from "./screen-score"

function row(symbol: string, ratios: ScoreInput["ratios"]): ScoreInput {
  return { symbol, name: symbol, sector: "Healthcare", ratios }
}

test("a richer return and a cheaper multiple stands out against peers", () => {
  const scored = scoreIndustry(
    [
      row("RICH", { pe: 12, marketCapCr: 1000, dividendYield: 2, profitVar: 20, salesVar: 15, roce: 28 }),
      row("MID", { pe: 22, marketCapCr: 800, dividendYield: 1, profitVar: 8, salesVar: 6, roce: 14 }),
      row("THIN", { pe: 40, marketCapCr: 500, dividendYield: 0, profitVar: -10, salesVar: -5, roce: 6 }),
    ],
    false,
  )
  assert.equal(scored[0].symbol, "RICH")
  assert.equal(scored[0].bandId, "stands-out")
  assert.ok((scored[0].score ?? 0) > (scored[2].score ?? 0))
  assert.equal(scored[2].symbol, "THIN")
})

test("a one-quarter spike does not win on a flattered multiple", () => {
  const scored = scoreIndustry(
    [
      row("SPIKE", { pe: 3, marketCapCr: 100, dividendYield: 0, profitVar: 400, salesVar: 250, roce: 160 }),
      row("STEADY", { pe: 16, marketCapCr: 1000, dividendYield: 1, profitVar: 60, salesVar: 60, roce: 50 }),
      row("PLAIN", { pe: 30, marketCapCr: 800, dividendYield: 0.4, profitVar: 4, salesVar: 3, roce: 12 }),
    ],
    false,
  )
  const spike = scored.find((item) => item.symbol === "SPIKE")
  const steady = scored.find((item) => item.symbol === "STEADY")
  assert.ok((steady?.score ?? 0) >= (spike?.score ?? 0))
  assert.equal(scored[0].symbol, "STEADY")
})

test("financial companies are not scored on return on capital", () => {
  const scored = scoreIndustry(
    [
      row("BANK", { pe: 10, marketCapCr: 1000, dividendYield: 1, profitVar: 12, salesVar: 10, roce: 2 }),
      row("OTHER", { pe: 30, marketCapCr: 1000, dividendYield: 0, profitVar: -20, salesVar: -10, roce: 80 }),
    ],
    true,
  )
  assert.equal(scored[0].symbol, "BANK")
})

test("a share with no ratios stays unscored", () => {
  const scored = scoreIndustry(
    [
      row("NONE", null),
      row("A", { pe: 10, marketCapCr: 1, dividendYield: 1, profitVar: 10, salesVar: 10, roce: 20 }),
      row("B", { pe: 20, marketCapCr: 1, dividendYield: 1, profitVar: 5, salesVar: 5, roce: 10 }),
    ],
    false,
  )
  const none = scored.find((item) => item.symbol === "NONE")
  assert.equal(none?.score, null)
  assert.equal(none?.bandId, "unscored")
})
