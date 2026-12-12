import assert from "node:assert/strict"
import test from "node:test"
import { assessEvent, explainEvent, selectCalendar, type CalendarEvent } from "./crypto-news"

test("a hotter US inflation forecast leans against crypto", () => {
  const text = explainEvent(event({ title: "CPI m/m", country: "USD", impact: "High", forecast: "0.4%", previous: "0.2%" }))
  assert.match(text, /presses crypto/i)
  assert.match(text, /firmer dollar/i)
})

test("a cooler US inflation forecast leans toward crypto", () => {
  const text = explainEvent(event({ title: "Core PCE Price Index", country: "USD", impact: "High", forecast: "0.1%", previous: "0.3%" }))
  assert.match(text, /firmer crypto tape/i)
})

test("a Fed event is read as a rate path for crypto", () => {
  const text = explainEvent(event({ title: "FOMC Statement", country: "USD", impact: "High", forecast: "", previous: "" }))
  assert.match(text, /weighs on crypto/i)
})

test("a hotter inflation forecast is selling pressure and a cooler one is buying", () => {
  assert.equal(assessEvent(event({ title: "CPI m/m", country: "USD", impact: "High", forecast: "0.4%", previous: "0.2%" })).bias, "sell")
  assert.equal(assessEvent(event({ title: "Core PCE Price Index", country: "USD", impact: "High", forecast: "0.1%", previous: "0.3%" })).bias, "buy")
})

test("an equal jobs forecast and a foreign release stay neutral", () => {
  assert.equal(assessEvent(event({ title: "Unemployment Rate", country: "USD", impact: "High", forecast: "4.1%", previous: "4.1%" })).bias, "neutral")
  assert.equal(assessEvent(event({ title: "Official Bank Rate", country: "GBP", impact: "High", forecast: "4.00%", previous: "4.25%" })).bias, "neutral")
})

test("a higher unemployment forecast is buying, because it is a weaker jobs print", () => {
  const read = assessEvent(event({ title: "Unemployment Rate", country: "USD", impact: "High", forecast: "4.3%", previous: "4.1%" }))
  assert.equal(read.bias, "buy")
  assert.match(read.effect, /firmer crypto tape/i)
})

test("a non-US high-impact event is a volatility window", () => {
  const text = explainEvent(event({ title: "Official Bank Rate", country: "GBP", impact: "High", forecast: "4.00%", previous: "4.25%" }))
  assert.match(text, /not a direct coin signal/i)
})

test("the latest high and medium events are listed first", () => {
  const now = Date.parse("2026-12-03T12:00:00Z")
  const items = selectCalendar(
    [
      event({ title: "CPI", country: "USD", impact: "High", date: "2026-12-04T13:30:00Z" }),
      event({ title: "Old print", country: "USD", impact: "High", date: "2026-11-01T13:30:00Z" }),
      event({ title: "Speech", country: "EUR", impact: "Low", date: "2026-12-04T15:00:00Z" }),
      event({ title: "GDP", country: "USD", impact: "Medium", date: "2026-12-03T18:00:00Z" }),
    ],
    now,
  )
  assert.deepEqual(
    items.map((item) => item.title),
    ["CPI", "GDP"],
  )
})

function event(patch: Partial<CalendarEvent> & { title: string; country: string; impact: string }): CalendarEvent {
  return {
    title: patch.title,
    country: patch.country,
    date: patch.date ?? "2026-12-04T13:30:00Z",
    impact: patch.impact,
    forecast: patch.forecast ?? "",
    previous: patch.previous ?? "",
  }
}
