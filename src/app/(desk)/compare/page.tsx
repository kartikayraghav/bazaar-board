import { Suspense } from "react"
import { Comparer, type CompareStock } from "@/components/comparer"
import { getListings } from "@/lib/listings"
import { getVerdict } from "@/lib/screen"

export const metadata = {
  title: "Compare",
  description: "Add NSE shares and see which to buy, hold, or sell.",
}

export default function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ symbols?: string | string[] }>
}) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted-foreground">Opening the comparer…</main>}>
      <CompareBody searchParams={searchParams} />
    </Suspense>
  )
}

async function CompareBody({
  searchParams,
}: {
  searchParams: Promise<{ symbols?: string | string[] }>
}) {
  const query = await searchParams
  const symbols = normalize(query.symbols)
  const catalog: CompareStock[] = getListings().stocks.map((stock) => {
    const verdict = getVerdict(stock.symbol)
    return {
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      score: verdict?.score ?? null,
      fundamentalScore: verdict?.fundamentalScore ?? null,
      technicalScore: verdict?.technicalScore ?? null,
      bandId: verdict?.bandId ?? "unscored",
      bandLabel: verdict?.bandLabel ?? "Not scored",
    }
  })

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs uppercase tracking-[0.18em] text-seal">Compare</p>
      <h1 className="mt-3 max-w-3xl font-serif text-5xl tracking-tight">Add shares. Then buy, hold, or sell.</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-muted-foreground">
        Search any NSE share and add it. The call uses each score against that share’s own industry, then ranks this
        basket. A name has to stand out to be a buy. This is not personal advice.
      </p>
      <div className="mt-8">
        <Comparer catalog={catalog} initialSymbols={symbols} />
      </div>
    </main>
  )
}

function normalize(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value.join(",") : (value ?? "")
  return [...new Set(raw.split(",").map((item) => item.trim().toUpperCase()).filter(Boolean))].slice(0, 6)
}
