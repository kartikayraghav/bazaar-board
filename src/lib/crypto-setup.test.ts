import assert from "node:assert/strict"
import test from "node:test"
import { analyzeBars, backtestBars, classifySetup, sma, swept50Dma, volumeContraction, type DailyBar } from "./crypto-setup"

test("the 50-day average uses the last 50 closes", () => {
  const values = Array.from({ length: 50 }, (_, index) => index + 1)
  assert.equal(sma(values, 50), average(values))
  assert.equal(sma(values.slice(0, 49), 50), null)
})

test("volume contraction is the last 10 sessions against the 30 before them", () => {
  const quiet = volumeContraction([...Array(30).fill(1000), ...Array(10).fill(500)])
  assert.equal(quiet.contracting, true)
  assert.equal(quiet.ratio, 0.5)
  const loud = volumeContraction([...Array(30).fill(500), ...Array(10).fill(1000)])
  assert.equal(loud.contracting, false)
})

test("price above the 50 DMA and under the 200 DMA uses those averages as support and resistance", () => {
  const setup = classifySetup({ close: 95, sma50: 100, sma200: 80, volumeContracting: true, volumeRatio: 0.6, swept: false })
  assert.equal(setup.phase, "accumulation")
  assert.equal(setup.side, "long")
  assert.equal(setup.support.name, "200 DMA")
  assert.equal(setup.resistance.name, "50 DMA")
  assert.equal(setup.resistanceOverhead, true)
})

test("a quiet sweep back above the 50 DMA is manipulation", () => {
  const setup = classifySetup({ close: 101, sma50: 100, sma200: 120, volumeContracting: false, volumeRatio: 1, swept: true })
  assert.equal(setup.phase, "manipulation")
  assert.equal(setup.side, "short")
  assert.match(setup.suggestion, /manipulation/i)
})

test("an extended rally with active volume is distribution and is not a short yet", () => {
  const setup = classifySetup({ close: 120, sma50: 100, sma200: 90, volumeContracting: false, volumeRatio: 1.2, swept: false })
  assert.equal(setup.phase, "distribution")
  assert.equal(setup.side, "flat")
  assert.match(setup.suggestion, /Do not chase/)
})

test("distribution under the 50 DMA is a short plan", () => {
  const setup = classifySetup({ close: 70, sma50: 90, sma200: 100, volumeContracting: false, volumeRatio: 1.3, swept: false })
  assert.equal(setup.phase, "distribution")
  assert.equal(setup.side, "short")
})

test("a pierce of the 50 DMA that closes back above it is a sweep", () => {
  const bars = Array.from({ length: 10 }, (_, index) => bar(index, 100, 1000))
  bars.push(bar(10, 101, 900, { low: 99, close: 101 }))
  assert.equal(swept50Dma(bars, 100), true)
  bars.push(bar(11, 90, 900, { low: 89, close: 90 }))
  assert.equal(swept50Dma(bars, 100), false)
})

test("the backtest follows a quiet base into a higher close", () => {
  const bars: DailyBar[] = []
  for (let index = 0; index < 200; index += 1) bars.push(bar(index, 100, 1000))
  for (let index = 200; index < 215; index += 1) bars.push(bar(index, 103, 400, { low: 102.5, high: 103.5 }))
  for (let index = 215; index < 240; index += 1) bars.push(bar(index, 112, 1000))
  const setup = analyzeBars(bars.slice(0, 211))
  assert.equal(setup?.phase, "accumulation")
  assert.equal(setup?.side, "long")
  const result = backtestBars(bars)
  assert.ok(result.trades >= 1)
  assert.equal(result.wins + result.losses, result.trades)
  assert.ok((result.averageReturnPct ?? 0) > 0)
  assert.ok(result.cases.length <= 5)
})

function average(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function bar(index: number, close: number, volume: number, patch?: Partial<DailyBar>): DailyBar {
  return {
    time: 1_700_000_000 + index * 86_400,
    open: close,
    high: close + 1,
    low: close - 1,
    close,
    volume,
    ...patch,
  }
}
