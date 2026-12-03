"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { BandPill } from "@/components/band-pill"
import { changeClass, useLiveQuotes } from "@/components/live-quote"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { compareCalls, compareHeadline, type CallId } from "@/lib/compare-call"
import { inrPrice, signedPct } from "@/lib/format"
import type { BandId } from "@/lib/types"
import { cn } from "@/lib/utils"

export type CompareStock = {
  symbol: string
  name: string
  sector: string
  score: number | null
  fundamentalScore: number | null
  technicalScore: number | null
  bandId: BandId
  bandLabel: string
}

const MAX = 6

const CALL_TONE: Record<CallId, string> = {
  buy: "bg-good-bg text-good",
  hold: "bg-hold-bg text-hold",
  sell: "bg-weak-bg text-weak",
  none: "bg-muted text-muted-foreground",
}

export function Comparer({ catalog, initialSymbols }: { catalog: CompareStock[]; initialSymbols: string[] }) {
  const router = useRouter()
  const bySymbol = useMemo(() => new Map(catalog.map((stock) => [stock.symbol, stock])), [catalog])
  const [symbols, setSymbols] = useState(() => initialSymbols.filter((symbol) => bySymbol.has(symbol)).slice(0, MAX))
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()

  useEffect(() => {
    const next = symbols.join(",")
    const current = new URLSearchParams(window.location.search).get("symbols") ?? ""
    if (current === next) return
    const params = new URLSearchParams()
    if (next) params.set("symbols", next)
    router.replace(params.toString() ? `/compare?${params}` : "/compare", { scroll: false })
  }, [router, symbols])

  const matches = useMemo(() => {
    if (!needle) return []
    return catalog
      .filter((stock) => !symbols.includes(stock.symbol))
      .filter((stock) => stock.symbol.toLowerCase().includes(needle) || stock.name.toLowerCase().includes(needle))
      .sort((a, b) => rank(a, needle) - rank(b, needle) || a.name.localeCompare(b.name))
      .slice(0, 8)
  }, [catalog, needle, symbols])

  const selected = symbols.flatMap((symbol) => {
    const stock = bySymbol.get(symbol)
    return stock ? [stock] : []
  })
  const calls = compareCalls(selected)
  const callOf = new Map(calls.map((item) => [item.symbol, item]))
  const ordered = [...selected].sort((a, b) => {
    const left = callOf.get(a.symbol)
    const right = callOf.get(b.symbol)
    const byCall = CALL_ORDER[left?.id ?? "none"] - CALL_ORDER[right?.id ?? "none"]
    if (byCall !== 0) return byCall
    return (b.score ?? -1) - (a.score ?? -1)
  })
  const { quotes, status } = useLiveQuotes(selected.map((stock) => stock.symbol))
  const full = symbols.length >= MAX

  function add(symbol: string) {
    setSymbols((current) => (current.includes(symbol) || current.length >= MAX ? current : [...current, symbol]))
    setQuery("")
  }

  function remove(symbol: string) {
    setSymbols((current) => current.filter((item) => item !== symbol))
  }

  return (
    <div className="min-w-0">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(event) => {
          event.preventDefault()
          if (matches[0]) add(matches[0].symbol)
        }}
      >
        <label className="block min-w-0 flex-1">
          <span className="sr-only">Find a share to add</span>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name or symbol, such as TCS"
            className="h-11 bg-card px-3"
            disabled={full}
          />
        </label>
        <Button type="submit" className="h-11 px-4" disabled={full || matches.length === 0}>
          Add
        </Button>
      </form>
      {full ? <p className="mt-2 text-sm text-muted-foreground">Six shares is the limit for one comparison.</p> : null}
      {needle && matches.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No NSE share matches “{query.trim()}”.</p>
      ) : null}
      {matches.length ? (
        <ul className="mt-3 overflow-hidden rounded-xl border border-border bg-card">
          {matches.map((stock) => (
            <li key={stock.symbol} className="border-b border-border last:border-0">
              <button
                type="button"
                className="flex w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/60"
                onClick={() => add(stock.symbol)}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{stock.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {stock.symbol} · {stock.sector}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-seal">Add</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {selected.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {selected.map((stock) => (
            <button
              key={stock.symbol}
              type="button"
              onClick={() => remove(stock.symbol)}
              className="max-w-full rounded-full border border-border bg-card px-3 py-1 text-left text-sm hover:border-foreground/30"
            >
              <span className="font-medium">{stock.symbol}</span>
              <span className="ml-2 text-muted-foreground">Remove</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded-xl border border-dashed border-border bg-card px-4 py-8 text-sm leading-6 text-muted-foreground">
          Add two or more shares. The call says which to buy, which to hold, and which to sell.
        </p>
      )}

      {selected.length ? (
        <>
          <p className="mt-8 font-serif text-3xl tracking-tight">{compareHeadline(selected, calls)}</p>
          <div className="mt-5 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {ordered.map((stock) => {
              const decision = callOf.get(stock.symbol)
              const quote = quotes[stock.symbol]
              return (
                <article key={stock.symbol} className="min-w-0 rounded-xl border border-border bg-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium uppercase tracking-[0.14em]", CALL_TONE[decision?.id ?? "none"])}>
                      {decision?.label ?? "No call"}
                    </span>
                    <button type="button" onClick={() => remove(stock.symbol)} className="text-xs text-muted-foreground hover:text-foreground">
                      Remove
                    </button>
                  </div>
                  <h2 className="mt-3 font-serif text-2xl leading-tight tracking-tight">
                    <Link href={`/stock/${stock.symbol}`} className="hover:text-seal">
                      {stock.name}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {stock.symbol} · {stock.sector}
                  </p>
                  <p className="mt-3 text-sm leading-6">{decision?.reason}</p>
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="font-serif text-4xl tabular-nums leading-none">{stock.score ?? "—"}</div>
                      <div className="mt-2">
                        <BandPill id={stock.bandId} label={stock.bandLabel} />
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums">{quote ? inrPrice(quote.price) : status === "ready" || status === "error" ? "—" : "…"}</div>
                      <div className={changeClass(quote?.changePct)}>{quote ? signedPct(quote.changePct) : ""}</div>
                    </div>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-muted-foreground">
                    Fundamentals {stock.fundamentalScore ?? "—"} · chart {stock.technicalScore ?? "—"}
                  </p>
                </article>
              )
            })}
          </div>
        </>
      ) : null}
    </div>
  )
}

const CALL_ORDER: Record<CallId, number> = { buy: 0, hold: 1, sell: 2, none: 3 }

function rank(stock: CompareStock, needle: string) {
  const symbol = stock.symbol.toLowerCase()
  const name = stock.name.toLowerCase()
  if (symbol === needle) return 0
  if (symbol.startsWith(needle)) return 1
  if (name.startsWith(needle)) return 2
  if (symbol.includes(needle)) return 3
  return 4
}
