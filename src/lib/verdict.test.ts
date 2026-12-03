import assert from "node:assert/strict"
import test from "node:test"
import { scoreIndustry, type ScoreInput } from "./screen-score"
import { indicatorsFromCloses, rsi, rsiHealth, scoreTechnicals } from "./technical"
import { blendSector } from "./verdict"

function climb(start: number, steps: number, gain: number) {
  const closes = [start]
  for (let index = 0; index < steps; index += 1) closes.push(closes[closes.length - 1] * (1 + gain))
  return closes
}

test("RSI is high after a steady rise and low after a steady fall", () => {
  const up = rsi(climb(100, 40, 0.01))
  const down = rsi(climb(100, 40, -0.01))
  assert.ok((up ?? 0) > 70)
  assert.ok((down ?? 100) < 30)
})

test("a steady RSI outranks a blow-off and a breakdown", () => {
  assert.ok(rsiHealth(58) > rsiHealth(88))
  assert.ok(rsiHealth(58) > rsiHealth(25))
})

test("an uptrend outscores a downtrend inside the same industry", () => {
  const scored = scoreTechnicals([
    { symbol: "UP", name: "Up", sector: "Power", technical: indicatorsFromCloses(climb(100, 220, 0.002)) },
    { symbol: "FLAT", name: "Flat", sector: "Power", technical: indicatorsFromCloses(Array.from({ length: 230 }, () => 100)) },
    { symbol: "DOWN", name: "Down", sector: "Power", technical: indicatorsFromCloses(climb(100, 220, -0.002)) },
  ])
  assert.equal(scored[0].symbol, "UP")
  assert.equal(scored[2].symbol, "DOWN")
  assert.ok((scored[0].score ?? 0) > (scored[2].score ?? 0))
  assert.ok(scored[0].notes.some((note) => note.detail.includes("50-day")))
})

test("a missing chart is counted as the middle, not dropped", () => {
  const fundamentals = scoreIndustry(
    [
      row("ONLY", { pe: 12, marketCapCr: 1, dividendYield: 2, profitVar: 18, salesVar: 12, roce: 28 }),
      row("OTHER", { pe: 30, marketCapCr: 1, dividendYield: 0, profitVar: 2, salesVar: 1, roce: 8 }),
    ],
    false,
  )
  const [only] = blendSector(fundamentals, [])
  assert.equal(only.symbol, "ONLY")
  assert.equal(only.technicalScore, null)
  assert.ok(only.score != null && only.fundamentalScore != null)
  assert.ok(only.score < only.fundamentalScore)
  assert.match(only.summary, /counted as 50/)
})

test("the blended score sits between fundamentals and the chart, closer to the fundamentals", () => {
  const fundamentals = scoreIndustry(
    [
      row("STRONG", { pe: 10, marketCapCr: 1, dividendYield: 2, profitVar: 20, salesVar: 12, roce: 30 }),
      row("WEAK", { pe: 40, marketCapCr: 1, dividendYield: 0, profitVar: -15, salesVar: -8, roce: 4 }),
    ],
    false,
  )
  const technicals = scoreTechnicals([
    { symbol: "STRONG", name: "STRONG", sector: "Healthcare", technical: indicatorsFromCloses(climb(100, 220, -0.001)) },
    { symbol: "WEAK", name: "WEAK", sector: "Healthcare", technical: indicatorsFromCloses(climb(100, 220, 0.003)) },
  ])
  const [strong] = blendSector(fundamentals, technicals).filter((item) => item.symbol === "STRONG")
  assert.ok(strong.fundamentalScore != null && strong.technicalScore != null && strong.score != null)
  assert.ok(strong.score < strong.fundamentalScore)
  assert.ok(strong.score > strong.technicalScore)
  assert.match(strong.summary, /60%/)
  assert.ok(strong.fundamentalNotes.length >= 2)
  assert.ok(strong.technicalNotes.length >= 2)
})

function row(symbol: string, ratios: ScoreInput["ratios"]): ScoreInput {
  return { symbol, name: symbol, sector: "Healthcare", ratios }
}
