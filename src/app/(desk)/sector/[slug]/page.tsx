import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { BandPill } from "@/components/band-pill"
import { StockTable, type TableRow } from "@/components/stock-table"
import { buttonVariants } from "@/components/ui/button"
import { inrPrice, signedPct } from "@/lib/format"
import { getMarket, getSector } from "@/lib/market"
import { METRICS, TABLE_KEYS } from "@/lib/metrics"
import type { ScoredStock } from "@/lib/types"
import { cn } from "@/lib/utils"

export function generateStaticParams() {
  return getMarket().sectors.map((sector) => ({ slug: sector.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const sector = getSector(slug)
  return { title: sector ? sector.name : "Sector" }
}

export default function SectorPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl px-4 py-10 text-sm text-muted-foreground">Opening the sector…</main>
      }
    >
      <SectorBody params={params} />
    </Suspense>
  )
}

async function SectorBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const sector = getSector(slug)
  if (!sector) notFound()
  const market = getMarket()
  const missing = market.errors.filter((error) => error.sector === sector.slug)
  const leader = sector.leader
  const topThree = sector.stocks.slice(0, 3).map((stock) => stock.symbol).join(",")

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
        <Link href="/" className="hover:text-foreground">
          Sectors
        </Link>
        <span className="px-2">/</span>
        {sector.kicker}
      </p>
      <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-serif text-5xl tracking-tight">{sector.name}</h1>
          <p className="mt-3 text-lg leading-8 text-muted-foreground">{sector.summary}</p>
        </div>
        <Link href={`/compare?symbols=${topThree}`} className={cn(buttonVariants({ variant: "outline" }), "h-10 px-4")}>
          Compare the top three
        </Link>
      </div>

      {leader && leader.score != null ? (
        <section className="mt-8 grid gap-6 rounded-2xl border border-border bg-card p-5 sm:p-7 lg:grid-cols-[1fr_220px]">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-seal">The read on this set</p>
            <h2 className="mt-2 font-serif text-3xl tracking-tight">{leader.lead}</h2>
            <div className="mt-3">
              <BandPill id={leader.band.id} label={leader.band.label} />
            </div>
            <ul className="mt-5 space-y-2 text-sm leading-6">
              {leader.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
              {leader.reasons.length === 0 ? (
                <li className="text-muted-foreground">No single ratio stands far above the rest of the set.</li>
              ) : null}
            </ul>
            {leader.cautions.length || leader.flags.length ? (
              <div className="mt-4 space-y-2 border-t border-border pt-4 text-sm leading-6">
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Hold on</p>
                {leader.cautions.map((item) => (
                  <p key={item}>{item}</p>
                ))}
                {leader.flags.map((item) => (
                  <p key={item}>{item}</p>
                ))}
              </div>
            ) : null}
            <Link href={`/stock/${leader.symbol}`} className="mt-5 inline-block text-sm font-medium text-seal hover:underline">
              Open {leader.name}
            </Link>
          </div>
          <div className="flex items-end justify-between gap-4 lg:flex-col lg:items-start">
            <div>
              <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Score</div>
              <div className="font-serif text-7xl tabular-nums leading-none">{leader.score}</div>
              <p className="mt-2 max-w-[14rem] text-sm text-muted-foreground">
                Out of 100, against {leader.peerCount} names in {sector.name} only.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <p className="mt-8 rounded-xl border border-dashed border-border bg-card px-4 py-8 text-sm text-muted-foreground">
          This sector has no scored companies in the snapshot.
        </p>
      )}

      {missing.length ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Not in this snapshot: {missing.map((error) => error.symbol).join(", ")}.
        </p>
      ) : null}

      <div className="mt-8">
        <StockTable rows={toRows(sector.stocks)} />
      </div>
    </main>
  )
}

function toRows(stocks: ScoredStock[]): TableRow[] {
  return stocks.map((stock) => ({
    symbol: stock.symbol,
    name: stock.name,
    score: stock.score,
    bandId: stock.band.id,
    bandLabel: stock.band.label,
    priceText: inrPrice(stock.price),
    priceSort: stock.price,
    changeText: signedPct(stock.changePct),
    changeUp: stock.changePct == null || stock.changePct === 0 ? null : stock.changePct > 0,
    cells: TABLE_KEYS[stock.lens]
      .filter((key) => stocks.some((item) => typeof item[key] === "number"))
      .map((key) => {
      const info = METRICS[key]
      const value = stock[key]
      const sort = typeof value === "number" ? value : null
      return { key, label: info.short, help: info.help, text: info.format(sort), sort }
    }),
  }))
}
