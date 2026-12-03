import Link from "next/link"
import { LiveQuoteBlock, PeerQuotes } from "@/components/live-quote"
import { ScoreBrief } from "@/components/score-brief"
import { buttonVariants } from "@/components/ui/button"
import type { Listing } from "@/lib/listings"
import type { Verdict } from "@/lib/verdict"
import { cn } from "@/lib/utils"

const SERIES_NOTE: Record<string, string> = {
  EQ: "Regular equity series.",
  BE: "Trade-to-trade series. Delivery is compulsory, so it can be harder to exit.",
  BZ: "Z group. These names often trade thinly, or not at all.",
}

export function ListingStock({
  listing,
  peers,
  verdict,
}: {
  listing: Listing
  peers: Array<Listing & { score: number | null; bandLabel: string | null }>
  verdict: Verdict | null
}) {
  const seriesNote = SERIES_NOTE[listing.series] ?? `${listing.series} series.`
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
        <Link href="/shares" className="hover:text-foreground">
          All shares
        </Link>
        <span className="px-2">/</span>
        <Link href={`/shares?sector=${listing.sectorSlug}`} className="hover:text-foreground">
          {listing.sector}
        </Link>
      </p>
      <div className="mt-4 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-serif text-5xl tracking-tight">{listing.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {listing.symbol} · {listing.series} · {listing.sector}
          </p>
          <p className="mt-3 max-w-2xl text-base leading-7">{seriesNote}</p>
        </div>
        <LiveQuoteBlock symbol={listing.symbol} />
      </div>

      <ScoreBrief verdict={verdict} />
      <div className="mt-4">
        <Link href={`/shares?sector=${listing.sectorSlug}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          All of {listing.sector}
        </Link>
      </div>

      {peers.length ? (
        <section className="mt-10">
          <div className="flex items-end justify-between gap-4">
            <h3 className="font-serif text-2xl">Others in {listing.sector}</h3>
            <Link
              href={`/shares?sector=${listing.sectorSlug}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Full industry
            </Link>
          </div>
          <PeerQuotes
            peers={peers.map((peer) => ({
              symbol: peer.symbol,
              name: peer.name,
              note: peer.score == null ? null : `${peer.score}${peer.bandLabel ? ` · ${peer.bandLabel}` : ""}`,
            }))}
          />
        </section>
      ) : null}

      <p className="mt-8 text-sm">
        <a
          href={`https://www.screener.in/company/${encodeURIComponent(listing.symbol)}/`}
          className="text-seal hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          Company page on Screener
        </a>
      </p>
    </main>
  )
}
