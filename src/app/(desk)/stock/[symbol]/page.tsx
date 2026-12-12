import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { BandPill } from "@/components/band-pill"
import { HistoryBars } from "@/components/history-bars"
import { ListingStock } from "@/components/listing-stock"
import { ScoreBrief } from "@/components/score-brief"
import { LiveQuoteBlock } from "@/components/live-quote"
import { buttonVariants } from "@/components/ui/button"
import { inrPrice, ordinal, yearPhrase } from "@/lib/format"
import { getListing, listingsInSector } from "@/lib/listings"
import { getMarket, getStock } from "@/lib/market"
import { getVerdict } from "@/lib/screen"
import { DETAIL_KEYS, METRICS } from "@/lib/metrics"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return getMarket().stocks.map((stock) => ({ symbol: stock.symbol }))
}

export async function generateMetadata({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params
  const found = getStock(symbol)
  if (found) return { title: found.stock.name }
  const listing = getListing(symbol)
  return { title: listing ? listing.name : "Stock" }
}

export default function StockPage({ params }: { params: Promise<{ symbol: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl px-4 py-10 text-sm text-muted-foreground">Opening the company…</main>
      }
    >
      <StockBody params={params} />
    </Suspense>
  )
}

async function StockBody({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params
  const found = getStock(symbol)
  const listing = getListing(symbol)
  if (!found) {
    if (!listing) notFound()
    const peers = listingsInSector(listing.sectorSlug).filter((item) => item.symbol !== listing.symbol)
    const index = peers.findIndex((item) => item.symbol > listing.symbol)
    const start = index === -1 ? 0 : index
    const neighbors = [...peers.slice(start, start + 6), ...peers.slice(0, Math.max(0, 6 - (peers.length - start)))].slice(0, 6)
    return (
      <ListingStock
        listing={listing}
        verdict={getVerdict(listing.symbol)}
        peers={neighbors.map((peer) => {
          const peerScore = getVerdict(peer.symbol)
          return { ...peer, score: peerScore?.score ?? null, bandLabel: peerScore?.bandLabel ?? null }
        })}
      />
    )
  }
  const { stock, sector } = found
  const verdict = getVerdict(stock.symbol)
  const range = weekShare(stock.price, stock.weekLow, stock.weekHigh)
  const peers = sector.stocks.filter((item) => item.symbol !== stock.symbol).slice(0, 5)

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Sectors
        </Link>
        <span className="px-2">/</span>
        <Link href={`/sector/${sector.slug}`} className="hover:text-foreground">
          {sector.name}
        </Link>
      </p>

      <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-serif text-5xl tracking-tight">{stock.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {stock.symbol} · {stock.statement === "consolidated" ? "Consolidated" : "Standalone"} ·{" "}
            {yearPhrase(stock.yearLabel)}
          </p>
          {listing ? (
            <p className="mt-2 text-sm">
              <Link href={`/shares?sector=${listing.sectorSlug}`} className="text-seal hover:underline">
                {listing.sector} on the full NSE list
              </Link>
            </p>
          ) : null}
          {stock.description ? <p className="mt-3 max-w-2xl text-base leading-7">{stock.description}</p> : null}
        </div>
        <LiveQuoteBlock symbol={stock.symbol} fallbackPrice={stock.price} fallbackChange={stock.changePct} />
      </div>

      {range != null ? (
        <div className="mt-6 max-w-md">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>52-week low {inrPrice(stock.weekLow)}</span>
            <span>High {inrPrice(stock.weekHigh)}</span>
          </div>
          <div className="relative mt-2 h-1.5 rounded-full bg-muted">
            <div className="absolute top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-background bg-seal" style={{ left: `calc(${range}% - 6px)` }} />
          </div>
        </div>
      ) : null}

      <section className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-3">
          <BandPill id={stock.band.id} label={stock.band.label} />
          <span className="text-sm text-muted-foreground">
            Rank {stock.rank} of {stock.peerCount}
          </span>
        </div>
        <h2 className="mt-3 max-w-3xl font-serif text-3xl tracking-tight">{stock.lead}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Score {stock.score ?? "—"} of 100. The number only means something next to the other names in {sector.name}.
        </p>
        {verdict && verdict.score != null ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Across every share in {verdict.sector}, fundamentals and the chart together: {verdict.score},{" "}
            {verdict.bandLabel.toLowerCase()}, {ordinal(verdict.rank)} of {verdict.peerCount}.
          </p>
        ) : null}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Why it scores here</h3>
            <ul className="mt-3 space-y-2 text-sm leading-6">
              {stock.reasons.length ? (
                stock.reasons.map((reason) => <li key={reason}>{reason}</li>)
              ) : (
                <li className="text-muted-foreground">No ratio is far ahead of the sector median. The rank is a blend.</li>
              )}
            </ul>
          </div>
          <div>
            <h3 className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Where it trails, or what to check</h3>
            <ul className="mt-3 space-y-2 text-sm leading-6">
              {stock.cautions.map((item) => (
                <li key={item}>{item}</li>
              ))}
              {stock.flags.map((item) => (
                <li key={item}>{item}</li>
              ))}
              {stock.cautions.length + stock.flags.length === 0 ? (
                <li className="text-muted-foreground">Nothing in this snapshot stands out as a weak spot against these peers.</li>
              ) : null}
            </ul>
          </div>
        </div>
      </section>

      <ScoreBrief verdict={verdict} />

      {stock.note ? (
        <p className="mt-4 rounded-xl border border-seal/30 bg-accent px-4 py-3 text-sm leading-6">{stock.note}</p>
      ) : null}

      <section className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <div>
          <h3 className="font-serif text-2xl">The four parts</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Each bar is this company against the sector, not against a perfect firm.</p>
          <div className="mt-4 space-y-4">
            {stock.pillars.map((pillar) => (
              <div key={pillar.id}>
                <div className="flex justify-between text-sm">
                  <span>{pillar.label}</span>
                  <span className="tabular-nums">{pillar.score}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-muted">
                  <div className="h-1.5 rounded-full bg-foreground" style={{ width: `${pillar.score}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 className="font-serif text-2xl">The figures</h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
            {DETAIL_KEYS[stock.lens].map((key) => {
              const info = METRICS[key]
              const value = stock[key]
              return (
                <div key={key}>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">{info.short}</dt>
                  <dd className="mt-1 text-lg tabular-nums">{info.format(typeof value === "number" ? value : null)}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      </section>

      <section className="mt-10">
        <h3 className="font-serif text-2xl">Six years of sales and profit</h3>
        <div className="mt-4 rounded-xl border border-border bg-card p-4 sm:p-5">
          <HistoryBars history={stock.history} />
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-4">
          <h3 className="font-serif text-2xl">Others in {sector.name}</h3>
          <Link href={`/sector/${sector.slug}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Full sector
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {peers.map((peer) => (
            <li key={peer.symbol}>
              <Link href={`/stock/${peer.symbol}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted/50">
                <span>
                  <span className="font-medium">{peer.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">#{peer.rank}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-serif text-2xl tabular-nums">{peer.score ?? "—"}</span>
                  <BandPill id={peer.band.id} label={peer.band.label} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-8 text-sm">
        <a href={stock.screenerUrl} className="text-seal hover:underline" target="_blank" rel="noreferrer">
          Statements on Screener
        </a>
      </p>
    </main>
  )
}

function weekShare(price: number | null, low: number | null, high: number | null) {
  if (price == null || low == null || high == null || high <= low) return null
  return Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100))
}
