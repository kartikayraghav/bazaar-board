"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { BandPill } from "@/components/band-pill"
import { changeClass, useLiveQuotes } from "@/components/live-quote"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { inrPrice, istClock, sharesCount, signedPct } from "@/lib/format"
import type { Listing, ListingSector } from "@/lib/listings"
import type { BandId } from "@/lib/types"

const PAGE_SIZE = 40

export type ScoredMark = {
  score: number | null
  bandId: BandId
  bandLabel: string
  summary: string
}

const SERIES = [
  { id: "all", label: "All series" },
  { id: "EQ", label: "EQ" },
  { id: "BE", label: "BE" },
  { id: "BZ", label: "BZ" },
] as const

export function SharesBoard({
  stocks,
  sectors,
  scored,
}: {
  stocks: Listing[]
  sectors: ListingSector[]
  scored: Record<string, ScoredMark>
}) {
  const search = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const [query, setQuery] = useState(search.get("q") ?? "")
  const [sector, setSector] = useState(search.get("sector") ?? "all")
  const [series, setSeries] = useState<(typeof SERIES)[number]["id"]>("all")
  const [page, setPage] = useState(Math.max(1, Number(search.get("page") ?? "1") || 1))

  useEffect(() => {
    const params = new URLSearchParams()
    const trimmed = query.trim()
    if (trimmed) params.set("q", trimmed)
    if (sector !== "all") params.set("sector", sector)
    if (page > 1) params.set("page", String(page))
    const next = params.toString()
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false })
  }, [page, pathname, query, router, sector])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return stocks.filter((stock) => {
      if (sector !== "all" && stock.sectorSlug !== sector) return false
      if (series !== "all" && stock.series !== series) return false
      if (!needle) return true
      return stock.symbol.toLowerCase().includes(needle) || stock.name.toLowerCase().includes(needle)
    })
  }, [query, sector, series, stocks])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const { quotes, status, session, asOf } = useLiveQuotes(visible.map((stock) => stock.symbol))
  const activeSector = sectors.find((item) => item.slug === sector)

  function pickSector(next: string) {
    setSector(next)
    setPage(1)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <label className="block min-w-0 flex-1">
          <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Search</span>
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            placeholder="Symbol or company, such as IRFC or Paytm"
            className="mt-1.5 h-11 bg-card px-3"
          />
        </label>
        <label className="block lg:w-80">
          <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Industry</span>
          <select
            value={sector}
            onChange={(event) => pickSector(event.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-input bg-card px-3 text-sm"
          >
            <option value="all">All industries ({stocks.length.toLocaleString("en-IN")})</option>
            {sectors.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name} ({item.count.toLocaleString("en-IN")})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SERIES.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={series === item.id ? "default" : "outline"}
            onClick={() => {
              setSeries(item.id)
              setPage(1)
            }}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          {filtered.length.toLocaleString("en-IN")} {filtered.length === 1 ? "share" : "shares"}
          {activeSector ? ` in ${activeSector.name}` : ""}
          {query.trim() ? ` matching “${query.trim()}”` : ""}
        </p>
        <p>
          {status === "error"
            ? "Live prices did not load."
            : status === "ready"
              ? `${session === "open" ? "Market open" : "Last traded prices"} · ${istClock(asOf)}`
              : "Fetching live prices…"}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-card px-4 py-10 text-sm text-muted-foreground">
          No NSE share matches this search. Try the symbol, or clear the industry filter.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:hidden">
            {visible.map((stock) => {
              const quote = quotes[stock.symbol]
              return (
                <li key={stock.symbol}>
                  <ShareLink
                    stock={stock}
                    priceText={quote ? inrPrice(quote.price) : status === "ready" || status === "error" ? "—" : "…"}
                    changeText={quote ? signedPct(quote.changePct) : ""}
                    change={quote?.changePct}
                    scored={scored[stock.symbol]}
                  />
                </li>
              )
            })}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Industry</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Day range</th>
                  <th className="px-4 py-3 font-medium">Volume</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((stock) => {
                  const quote = quotes[stock.symbol]
                  const mark = scored[stock.symbol]
                  return (
                    <tr key={stock.symbol} className="border-b border-border/80 last:border-0">
                      <td className="px-4 py-3">
                        <Link href={`/stock/${stock.symbol}`} className="font-medium hover:text-seal">
                          {stock.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {stock.symbol}
                          {stock.series !== "EQ" ? ` · ${stock.series}` : ""}
                        </div>
                        {mark?.summary ? (
                          <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">{mark.summary}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{stock.sector}</td>
                      <td className="px-4 py-3 tabular-nums">
                        <div>{quote ? inrPrice(quote.price) : status === "ready" || status === "error" ? "—" : "…"}</div>
                        <div className={changeClass(quote?.changePct)}>{quote ? signedPct(quote.changePct) : ""}</div>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">
                        {quote?.dayLow != null && quote.dayHigh != null
                          ? `${inrPrice(quote.dayLow)} – ${inrPrice(quote.dayHigh)}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{quote ? sharesCount(quote.volume) : "—"}</td>
                      <td className="px-4 py-3">
                        {mark ? (
                          <span className="flex items-center gap-2">
                            <span className="font-serif text-xl tabular-nums">{mark.score ?? "—"}</span>
                            <BandPill id={mark.bandId} label={mark.bandLabel} />
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not scored</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pageCount > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
            Previous
          </Button>
          <p className="text-sm text-muted-foreground">
            Page {safePage} of {pageCount}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage >= pageCount}
            onClick={() => setPage(safePage + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function ShareLink({
  stock,
  priceText,
  changeText,
  change,
  scored,
}: {
  stock: Listing
  priceText: string
  changeText: string
  change: number | null | undefined
  scored?: ScoredMark
}) {
  return (
    <Link href={`/stock/${stock.symbol}`} className="block px-4 py-3 hover:bg-muted/50">
      <div className="flex items-start justify-between gap-3">
        <span>
          <span className="block font-medium">{stock.name}</span>
          <span className="text-xs text-muted-foreground">
            {stock.symbol}
            {stock.series !== "EQ" ? ` · ${stock.series}` : ""} · {stock.sector}
          </span>
        </span>
        <span className="text-right">
          <span className="block tabular-nums">{priceText}</span>
          <span className={changeClass(change)}>{changeText}</span>
        </span>
      </div>
      {scored ? (
        <span className="mt-2 block">
          <span className="flex items-center gap-2">
            <span className="font-serif text-xl tabular-nums">{scored.score ?? "—"}</span>
            <BandPill id={scored.bandId} label={scored.bandLabel} />
          </span>
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">{scored.summary}</span>
        </span>
      ) : null}
    </Link>
  )
}
