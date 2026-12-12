import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

export type CalendarEvent = {
  title: string
  country: string
  date: string
  impact: string
  forecast: string
  previous: string
}

export type NewsBias = "buy" | "sell" | "neutral"

export type MarketNews = {
  title: string
  currency: string
  when: string
  impact: "High" | "Medium" | "Low"
  forecast: string
  previous: string
  effect: string
  bias: NewsBias
}

const CALENDARS = [
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
  "https://nfs.faireconomy.media/ff_calendar_nextweek.json",
]
const CACHE_FILE = path.join(process.cwd(), "data", "ff-calendar.json")
const CACHE_MS = 10 * 60 * 1000
let cached: { at: number; news: MarketNews[] } | null = null

async function readStoredEvents(): Promise<CalendarEvent[]> {
  try {
    const payload = JSON.parse(await readFile(CACHE_FILE, "utf8")) as CalendarEvent[]
    return Array.isArray(payload) ? payload : []
  } catch {
    return []
  }
}

async function storeEvents(events: CalendarEvent[]) {
  if (events.length === 0) return
  await mkdir(path.dirname(CACHE_FILE), { recursive: true })
  await writeFile(CACHE_FILE, JSON.stringify(events))
}

export async function loadMarketNews(now = Date.now()): Promise<MarketNews[]> {
  if (cached && now - cached.at < CACHE_MS) return cached.news
  const events: CalendarEvent[] = []
  for (const url of CALENDARS) {
    try {
      const response = await fetch(url, {
        headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      })
      if (!response.ok) continue
      const payload = (await response.json()) as CalendarEvent[]
      if (Array.isArray(payload)) events.push(...payload)
    } catch {
      continue
    }
  }
  const news = selectCalendar(events.length ? events : await readStoredEvents(), now)
  if (events.length > 0) {
    cached = { at: now, news }
    await storeEvents(events)
  }
  return news.length > 0 ? news : (cached?.news ?? [])
}

export function explainEvent(event: CalendarEvent) {
  return assessEvent(event).effect
}

export function assessEvent(event: CalendarEvent): { effect: string; bias: NewsBias } {
  const title = event.title.toLowerCase()
  const usd = event.country === "USD"
  const forecast = parsePrint(event.forecast)
  const previous = parsePrint(event.previous)
  const hotter = forecast != null && previous != null && forecast !== previous ? forecast > previous : null
  const weakerWhenHigher = matches(title, ["unemployment", "jobless"])

  if (usd && matches(title, ["cpi", "inflation", "pce", "ppi"])) {
    const read = readLean("inflation", hotter)
    return {
      bias: read.bias,
      effect: join(
        "A hotter inflation print usually lifts the dollar and presses crypto. A cooler print usually eases the dollar and can support crypto.",
        read.text,
      ),
    }
  }
  if (usd && matches(title, ["fomc", "fed", "interest rate", "powell", "fomc member"])) {
    const read = readLean("rates", hotter)
    return {
      bias: read.bias,
      effect: join("A firmer rate path or a hawkish Fed tone usually weighs on crypto. A dovish surprise can lift it.", read.text),
    }
  }
  if (usd && matches(title, ["non-farm", "nonfarm", "nfp", "unemployment", "adp", "jobless", "employment", "earnings"])) {
    const read = readLean("jobs", hotter, weakerWhenHigher)
    return {
      bias: read.bias,
      effect: join(
        "A much stronger jobs print usually supports the dollar and can weigh on crypto. A weak print does the opposite.",
        read.text,
      ),
    }
  }
  if (usd && matches(title, ["gdp", "retail sales", "consumer", "ism", "pmi"])) {
    const read = readLean("growth", hotter)
    return {
      bias: read.bias,
      effect: join(
        "A strong spending or growth surprise usually supports the dollar and can cool hopes of easier money, which leans against crypto.",
        read.text,
      ),
    }
  }
  if (usd && event.impact === "High") {
    return {
      bias: "neutral",
      effect: "This is a high-impact US release. Crypto often widens its range while the dollar reacts. Wait for the print before adding to a plan.",
    }
  }
  if (!usd && event.impact === "High") {
    return {
      bias: "neutral",
      effect: `${event.country} event. Crypto usually reacts only if the dollar moves with it. Treat the release as a volatility window, not a direct coin signal.`,
    }
  }
  return {
    bias: "neutral",
    effect: "Medium-impact release. Expect a shorter swing. Keep the coin plan smaller until the number is out.",
  }
}

export function selectCalendar(events: CalendarEvent[], now = Date.now()): MarketNews[] {
  const start = now - 24 * 60 * 60 * 1000
  const end = now + 8 * 24 * 60 * 60 * 1000
  return events
    .flatMap((event) => {
      const when = new Date(event.date).getTime()
      if (!Number.isFinite(when) || when < start || when > end) return []
      if (event.impact !== "High" && event.impact !== "Medium") return []
      const read = assessEvent(event)
      const impact: "High" | "Medium" = event.impact === "High" ? "High" : "Medium"
      return [
        {
          title: event.title,
          currency: event.country,
          when: event.date,
          impact,
          forecast: event.forecast,
          previous: event.previous,
          effect: read.effect,
          bias: read.bias,
        },
      ]
    })
    .sort((a, b) => new Date(b.when).getTime() - new Date(a.when).getTime())
    .slice(0, 14)
}

function matches(title: string, keys: string[]) {
  return keys.some((key) => title.includes(key))
}

function parsePrint(value: string) {
  const match = value.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/)
  return match ? Number(match[0]) : null
}

function readLean(kind: "inflation" | "rates" | "jobs" | "growth", hotter: boolean | null, weakerWhenHigher = false) {
  if (hotter == null) return { text: "", bias: "neutral" as const }
  const selling = weakerWhenHigher ? !hotter : hotter
  const tape = selling ? "a firmer dollar and a softer crypto tape" : "a softer dollar and a firmer crypto tape"
  const direction = hotter ? "above" : "below"
  return {
    bias: selling ? ("sell" as const) : ("buy" as const),
    text: `The forecast is ${direction} the previous ${kind} print, so a result that meets it leans toward ${tape}.`,
  }
}

function join(first: string, second: string) {
  return second ? `${first} ${second}` : first
}
