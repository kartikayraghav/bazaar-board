import { Suspense } from "react"
import { SharesBoard, type ScoredMark } from "@/components/shares-board"
import { snapshotWhen } from "@/lib/format"
import { getListings } from "@/lib/listings"
import { getVerdict } from "@/lib/screen"

export const metadata = {
  title: "All NSE shares",
  description: "Every equity on the NSE list, grouped by industry, with a live price.",
}

export default function SharesPage() {
  const listings = getListings()
  const scored: Record<string, ScoredMark> = {}
  for (const stock of listings.stocks) {
    const read = getVerdict(stock.symbol)
    if (!read || read.score == null) continue
    scored[stock.symbol] = {
      score: read.score,
      bandId: read.bandId,
      bandLabel: read.bandLabel,
      summary: read.summary,
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs uppercase tracking-[0.18em] text-seal">NSE list</p>
      <h1 className="mt-3 max-w-3xl font-serif text-5xl leading-[1.05] tracking-tight sm:text-6xl">
        Every equity on the NSE, with a live price.
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
        {listings.equityCount.toLocaleString("en-IN")} shares from the exchange list, grouped by industry. Each score
        is 60% fundamentals and 40% the chart, compared only with that industry. The line under a name says why.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        List pulled {snapshotWhen(listings.asOf)}. {listings.classified.toLocaleString("en-IN")} have an industry.
        EQ is the regular series, BE is trade-to-trade, and BZ is the Z group.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Opening the list…</p>}>
          <SharesBoard stocks={listings.stocks} sectors={listings.sectors} scored={scored} />
        </Suspense>
      </div>
    </main>
  )
}
