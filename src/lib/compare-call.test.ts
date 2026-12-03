import assert from "node:assert/strict"
import test from "node:test"
import { compareCalls, compareHeadline } from "./compare-call"

function row(symbol: string, score: number | null) {
  return { symbol, name: symbol, score }
}

test("a standout leads and a laggard is a sell", () => {
  const items = [row("LEAD", 72), row("WEAK", 40)]
  const calls = compareCalls(items)
  assert.equal(calls[0].id, "buy")
  assert.equal(calls[1].id, "sell")
  assert.match(compareHeadline(items, calls), /^Buy LEAD\. Sell WEAK\.$/)
})

test("tied standouts are all buys", () => {
  const calls = compareCalls([row("A", 80), row("B", 78)])
  assert.deepEqual(calls.map((item) => item.id), ["buy", "buy"])
})

test("a standout behind the leader is a hold", () => {
  const calls = compareCalls([row("A", 80), row("B", 74)])
  assert.deepEqual(calls.map((item) => item.id), ["buy", "hold"])
})

test("two respectable scores are holds, not a forced buy", () => {
  const calls = compareCalls([row("A", 64), row("B", 60)])
  assert.deepEqual(calls.map((item) => item.id), ["hold", "hold"])
})

test("a wide gap turns the trailer into a sell even above the lag line", () => {
  const calls = compareCalls([row("A", 60), row("B", 44)])
  assert.equal(calls.find((item) => item.symbol === "A")?.id, "hold")
  assert.equal(calls.find((item) => item.symbol === "B")?.id, "sell")
})

test("a basket of laggards is all sells", () => {
  const calls = compareCalls([row("A", 30), row("B", 28)])
  assert.deepEqual(calls.map((item) => item.id), ["sell", "sell"])
})

test("a missing score gets no call", () => {
  const calls = compareCalls([row("A", 80), row("B", null)])
  assert.equal(calls[1].id, "none")
})

test("one standout on its own is a buy", () => {
  const calls = compareCalls([row("A", 75)])
  assert.equal(calls[0].id, "buy")
})
