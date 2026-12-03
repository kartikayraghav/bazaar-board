"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { BandPill } from "@/components/band-pill"
import { Input } from "@/components/ui/input"
import type { ListingSector } from "@/lib/listings"
import type { BandId } from "@/lib/types"

export type BoardHit = {
  symbol: string
  name: string
  sector: string
  sectorSlug: string
  score: number | null
  bandId: BandId | null
  bandLabel: string | null
}

const NOTES: Record<string, string> = {
  healthcare: "Pharmaceuticals, hospitals, diagnostics, and the rest of health care.",
  "renewable-energy":
    "Solar, wind, hydro, and the firms that build that equipment. Mixed utilities such as NTPC stay in Power.",
  power: "Utilities that generate, move, or sell power, including the large thermal groups.",
}

export type StandoutCard = {
  standoutCount: number
  scoredCount: number
  leaders: Array<{
    symbol: string
    name: string
    score: number
    bandId: BandId
    bandLabel: string
    why: string
  }>
}

export function SectorBoard({
  sectors,
  stocks,
  standouts,
}: {
  sectors: ListingSector[]
  stocks: BoardHit[]
  standouts: Record<string, StandoutCard>
}) {
  const [query, setQuery] = useState("")
  const needle = query.trim().toLowerCase()
  const ordered = useMemo(() => {
    const rest = sectors.filter((sector) => sector.slug !== "not-classified")
    const unclassified = sectors.filter((sector) => sector.slug === "not-classified")
    rest.sort((a, b) => a.name.localeCompare(b.name))
    return [...rest, ...unclassified]
  }, [sectors])
  const matches = useMemo(() => {
    if (!needle) return []
    return stocks.filter((stock) => {
      return (
        stock.name.toLowerCase().includes(needle) ||
        stock.symbol.toLowerCase().includes(needle) ||
        stock.sector.toLowerCase().includes(needle)
      )
    })
  }, [needle, stocks])
  const hits = matches.slice(0, 8)

  return (
    <div className="min-w-0 space-y-8">
      <label className="block max-w-xl">
        <span className="sr-only">Search companies</span>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search healthcare, Waaree, IRFC…"
          className="h-11 bg-card px-3"
        />
      </label>

      {needle ? (
        <>
          {hits.length ? (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {hits.map((stock) => (
                <li key={stock.symbol}>
                  <Link
                    href={`/stock/${stock.symbol}`}
                    className="flex min-w-0 items-center justify-between gap-3 px-4 py-3 hover:bg-muted/60"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{stock.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {stock.symbol} · {stock.sector}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {stock.score != null ? (
                        <span className="font-serif text-2xl tabular-nums">{stock.score}</span>
                      ) : null}
                      {stock.bandId && stock.bandLabel ? (
                        <BandPill id={stock.bandId} label={stock.bandLabel} />
                      ) : (
                        <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Live quote</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-card px-4 py-8 text-sm text-muted-foreground">
              No NSE share matches “{query.trim()}”.
            </p>
          )}
          {matches.length > hits.length ? (
            <Link href={`/shares?q=${encodeURIComponent(query.trim())}`} className="text-sm text-seal hover:underline">
              See all {matches.length.toLocaleString("en-IN")} matches
            </Link>
          ) : null}
        </>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2" aria-label="Industries">
            {ordered.map((sector) => (
              <a
                key={sector.slug}
                href={`#sector-${sector.slug}`}
                className="rounded-full border border-border bg-card px-3 py-1 text-sm hover:border-foreground/30"
              >
                {sector.name}
                <span className="ml-1.5 tabular-nums text-muted-foreground">{sector.count}</span>
              </a>
            ))}
          </nav>
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {ordered.map((sector) => (
              <section
                key={sector.slug}
                id={`sector-${sector.slug}`}
                className="min-w-0 scroll-mt-6 rounded-xl border border-border bg-card p-5"
              >
                <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  {sector.count.toLocaleString("en-IN")} shares
                </div>
                <h2 className="mt-2 font-serif text-3xl tracking-tight">{sector.name}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {NOTES[sector.slug] ?? `Every NSE share filed under ${sector.name}.`}
                </p>
                <Standouts card={standouts[sector.slug]} />
                <Link href={`/shares?sector=${sector.slug}`} className="mt-4 inline-block text-sm text-seal hover:underline">
                  Open {sector.name}
                </Link>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Standouts({ card }: { card: StandoutCard | undefined }) {
  if (!card || card.scoredCount < 2 || card.leaders.length === 0) {
    return <p className="mt-4 text-sm text-muted-foreground">Not enough published ratios to score this section.</p>
  }
  const headline =
    card.standoutCount > 0
      ? `${card.standoutCount} stand out of ${card.scoredCount} scored`
      : `None clear 70. Highest of ${card.scoredCount} scored`
  return (
    <div className="mt-4">
      <div className="text-xs uppercase tracking-[0.14em] text-seal">{headline}</div>
      <ul className="mt-3 space-y-2">
        {card.leaders.map((leader) => (
          <li key={leader.symbol}>
            <Link href={`/stock/${leader.symbol}`} className="flex min-w-0 items-start justify-between gap-3 hover:text-seal">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium leading-5">{leader.name}</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{leader.why}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-serif text-2xl tabular-nums leading-none">{leader.score}</span>
                <BandPill id={leader.bandId} label={leader.bandLabel} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
