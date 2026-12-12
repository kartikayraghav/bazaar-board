import { Suspense } from "react"
import Link from "next/link"
import { CryptoGate } from "@/components/crypto-gate"
import { MarketSections } from "@/components/market-sections"
import { SectorBoard, type BoardHit, type StandoutCard } from "@/components/sector-board"
import { snapshotWhen } from "@/lib/format"
import { getListings } from "@/lib/listings"
import { getMarket } from "@/lib/market"
import { getSectorVerdicts, getVerdict, ratioAsOf, technicalAsOf } from "@/lib/screen"

export default function HomePage() {
  const market = getMarket()
  const listings = getListings()
  const stocks: BoardHit[] = listings.stocks.map((stock) => {
    const read = getVerdict(stock.symbol)
    return {
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      sectorSlug: stock.sectorSlug,
      score: read?.score ?? null,
      bandId: read?.bandId ?? null,
      bandLabel: read?.bandLabel ?? null,
    }
  })
  const standouts: Record<string, StandoutCard> = {}
  for (const sector of listings.sectors) {
    const scores = getSectorVerdicts(sector.slug)
    const scored = scores.filter((item) => item.score != null)
    const clear = scored.filter((item) => item.bandId === "stands-out")
    const leaders = (clear.length ? clear : scored).slice(0, 3)
    standouts[sector.slug] = {
      standoutCount: clear.length,
      scoredCount: scored.length,
      leaders: leaders.flatMap((item) =>
        item.score == null
          ? []
          : [
              {
                symbol: item.symbol,
                name: item.name,
                score: item.score,
                bandId: item.bandId,
                bandLabel: item.bandLabel,
                why:
                  item.fundamentalScore != null && item.technicalScore != null
                    ? `Fundamentals ${item.fundamentalScore} · chart ${item.technicalScore}`
                    : item.fundamentalScore != null
                      ? `Fundamentals ${item.fundamentalScore} · chart not available`
                      : `Chart ${item.technicalScore} · fundamentals not available`,
              },
            ],
      ),
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <MarketSections
        indian={
          <>
            <p className="text-xs uppercase tracking-[0.18em] text-seal">Indian market</p>
            <h1 className="mt-3 max-w-3xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
              Every industry on the NSE, on one screen.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
              Healthcare, renewable energy, and each of the other industries. A share stands out when its
              fundamentals and its chart both beat the rest of that industry. Open a name to read why.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              {listings.equityCount.toLocaleString("en-IN")} shares · {listings.sectors.length} sections · ratios{" "}
              {snapshotWhen(ratioAsOf())} · chart {snapshotWhen(technicalAsOf())}
            </p>
            <div className="mt-10">
              <SectorBoard sectors={listings.sectors} stocks={stocks} standouts={standouts} />
            </div>
            <section className="mt-14 border-t border-border pt-8">
              <h2 className="font-serif text-2xl tracking-tight">Fundamental read</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                A smaller researched set, scored only against its own peers. Snapshot {snapshotWhen(market.asOf)}.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {market.sectors.map((sector) => (
                  <Link
                    key={sector.slug}
                    href={`/sector/${sector.slug}`}
                    className="rounded-full border border-border bg-card px-3 py-1 text-sm hover:border-foreground/30"
                  >
                    {sector.name}
                  </Link>
                ))}
              </div>
            </section>
          </>
        }
        crypto={
          <Suspense fallback={<p className="text-sm text-muted-foreground">Checking your sign-in…</p>}>
            <CryptoGate />
          </Suspense>
        }
      />
    </main>
  )
}
