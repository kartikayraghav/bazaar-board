import { auth } from "@clerk/nextjs/server"
import { connection } from "next/server"
import { fetchQuotes } from "@/lib/quotes"
import { nseSession } from "@/lib/session"
import { loginRequired } from "@/lib/site-settings"

const SYMBOL = /^[A-Z0-9&-]{1,30}$/

export async function GET(request: Request) {
  await connection()
  if (await loginRequired()) await auth.protect()
  const raw = new URL(request.url).searchParams.get("symbols") ?? ""
  const symbols = [...new Set(raw.split(",").map((symbol) => symbol.trim().toUpperCase()).filter(Boolean))]
  if (symbols.length === 0 || symbols.length > 80) {
    return Response.json({ error: "Ask for between 1 and 80 symbols." }, { status: 400 })
  }
  if (symbols.some((symbol) => !SYMBOL.test(symbol))) {
    return Response.json({ error: "One of those symbols is not a valid NSE code." }, { status: 400 })
  }

  const quotes = await fetchQuotes(symbols)
  const times = Object.values(quotes).flatMap((quote) => (quote?.time != null ? [quote.time] : []))
  return Response.json({
    session: nseSession(),
    asOf: times.length ? Math.max(...times) : null,
    quotes,
  })
}
