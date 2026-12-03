"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { inrPrice, istClock, sharesCount, signedPct } from "@/lib/format"
import type { Quote } from "@/lib/quotes"
import { cn } from "@/lib/utils"

type Status = "idle" | "loading" | "ready" | "error"

export function useLiveQuotes(symbols: string[]) {
  const key = [...new Set(symbols.map((symbol) => symbol.toUpperCase()).filter(Boolean))].sort().join(",")
  const [quotes, setQuotes] = useState<Record<string, Quote | null>>({})
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const [session, setSession] = useState<"open" | "closed" | null>(null)
  const [asOf, setAsOf] = useState<number | null>(null)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    const list = key.split(",")

    async function load() {
      if (document.hidden) return
      try {
        const response = await fetch(`/api/quotes?symbols=${encodeURIComponent(list.join(","))}`, { cache: "no-store" })
        if (!response.ok) throw new Error(String(response.status))
        const body = (await response.json()) as {
          quotes: Record<string, Quote | null>
          session: "open" | "closed"
          asOf: number | null
        }
        if (cancelled) return
        setQuotes((current) => ({ ...current, ...body.quotes }))
        setSession(body.session)
        setAsOf(body.asOf)
        setFailedKey(null)
      } catch {
        if (!cancelled) setFailedKey(key)
      }
    }

    void load()
    const timer = window.setInterval(() => void load(), 20000)
    const onVisible = () => {
      if (!document.hidden) void load()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [key])

  const requested = key ? key.split(",") : []
  const settled = requested.length > 0 && requested.every((symbol) => Object.prototype.hasOwnProperty.call(quotes, symbol))
  const status: Status = !key ? "idle" : settled ? "ready" : failedKey === key ? "error" : "loading"

  return { quotes, status, session, asOf }
}

export function changeClass(change: number | null | undefined) {
  if (change == null || change === 0) return "text-sm text-muted-foreground"
  return change > 0 ? "text-sm text-good" : "text-sm text-weak"
}

export function LiveQuoteBlock({
  symbol,
  fallbackPrice = null,
  fallbackChange = null,
}: {
  symbol: string
  fallbackPrice?: number | null
  fallbackChange?: number | null
}) {
  const { quotes, status, session, asOf } = useLiveQuotes([symbol])
  const quote = quotes[symbol.toUpperCase()]
  const price = quote?.price ?? fallbackPrice
  const change = quote ? quote.changePct : fallbackChange

  return (
    <div className="text-left lg:w-72 lg:shrink-0 lg:text-right">
      <div className="font-serif text-4xl tabular-nums">{inrPrice(price)}</div>
      <div className={changeClass(change)}>
        {signedPct(change)} {quote ? "today" : fallbackPrice != null ? "in the snapshot" : ""}
      </div>
      {quote ? (
        <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          <p>
            {session === "open" ? "Market open" : "Last traded price"} · {istClock(quote.time ?? asOf)}
          </p>
          <p>
            {quote.volume != null ? <span className="whitespace-nowrap">Volume {sharesCount(quote.volume)}</span> : null}
            {quote.volume != null && quote.dayLow != null && quote.dayHigh != null ? " · " : null}
            {quote.dayLow != null && quote.dayHigh != null ? (
              <span className="whitespace-nowrap">
                Day {inrPrice(quote.dayLow)} – {inrPrice(quote.dayHigh)}
              </span>
            ) : null}
          </p>
        </div>
      ) : status === "error" ? (
        <p className="mt-1 text-xs text-muted-foreground">Live price did not load.</p>
      ) : (
        <p className="mt-1 text-xs text-muted-foreground">Fetching the live price…</p>
      )}
    </div>
  )
}

export function PeerQuotes({ peers }: { peers: { symbol: string; name: string; note?: string | null }[] }) {
  const { quotes, status } = useLiveQuotes(peers.map((peer) => peer.symbol))
  return (
    <ul className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {peers.map((peer) => {
        const quote = quotes[peer.symbol.toUpperCase()]
        return (
          <li key={peer.symbol}>
            <Link href={`/stock/${peer.symbol}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted/50">
              <span>
                <span className="font-medium">{peer.name}</span>
                <span className="ml-2 text-xs text-muted-foreground">{peer.symbol}</span>
                {peer.note ? <span className="mt-0.5 block text-xs text-muted-foreground">{peer.note}</span> : null}
              </span>
              <span className="text-right tabular-nums">
                <span className="block">{quote ? inrPrice(quote.price) : status === "ready" || status === "error" ? "—" : "…"}</span>
                {quote ? <span className={cn(changeClass(quote.changePct), "text-xs")}>{signedPct(quote.changePct)}</span> : null}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function LivePriceCells({ items }: { items: { symbol: string; fallback: number | null }[] }) {
  const { quotes, status } = useLiveQuotes(items.map((item) => item.symbol))
  return items.map((item) => {
    const quote = quotes[item.symbol.toUpperCase()]
    const price = quote?.price ?? item.fallback
    return (
      <td key={item.symbol} className="px-4 py-3 tabular-nums">
        <div>{inrPrice(price)}</div>
        {quote ? (
          <div className={cn(changeClass(quote.changePct), "text-xs")}>{signedPct(quote.changePct)}</div>
        ) : (
          <div className="text-xs text-muted-foreground">{status === "error" ? "Snapshot" : "Live…"}</div>
        )}
      </td>
    )
  })
}
