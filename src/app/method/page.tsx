import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { weightRows } from "@/lib/score"
import type { Lens } from "@/lib/types"

const LENSES: Array<{ id: Lens; label: string; note: string }> = [
  {
    id: "operating",
    label: "Companies",
    note: "Factories, consumer brands, IT services, energy, metals, cement, telecom. Debt and interest cover count.",
  },
  {
    id: "bank",
    label: "Banks",
    note: "Deposits are not treated as ordinary debt. The score uses return on equity, return on assets, growth, and price to book.",
  },
  {
    id: "nbfc",
    label: "NBFCs",
    note: "Lenders that are not banks. Borrowings are compared only with other NBFCs, alongside the financing margin.",
  },
]

export const metadata = {
  title: "Method",
}

export default function MethodPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs uppercase tracking-[0.18em] text-seal">How a stock earns the top spot</p>
      <h1 className="mt-3 font-serif text-5xl tracking-tight">Good means better than these peers, on these numbers.</h1>
      <div className="mt-6 space-y-4 text-base leading-7">
        <p>
          The home screen scores every listed share against the others in its own industry. Sixty
          percent of that score is fundamental: return on capital, the latest quarter’s sales and profit
          change, the earnings multiple, and the dividend yield. Forty percent is the chart: where the
          price sits against its 50-day and 200-day averages, the three-month and six-month change, RSI,
          and the position in the year’s range. A steady RSI, roughly 50 to 68, ranks above both a
          breakdown and a stretched spike. If either side is missing, that side counts as 50, so a gap
          in the data is not a free pass. Seventy and above is marked stands out. Financial companies
          are not scored on return on capital. A quarter that more than doubles sales or profit is left
          out of the earnings multiple, so a one-off spike does not look cheap. Each company page lists
          every figure that moved the score, and whether it helped or held the score back. A separate,
          narrower read still covers a researched set, and
          every company in that set is scored only against the others in its sector. A cheap steel
          stock is not “better” than an expensive software stock. Compare, in the top menu, turns
          those scores into a buy, a hold, or a sell for the shares you add. A buy has to stand out
          in its own industry. The weakest name in a weak basket is still not a buy.
        </p>
        <p>
          Inside a sector, each ratio is turned into a percentile. The best reading in the set scores
          at the top of that ratio, the weakest at the bottom, and the rest fall in between. Those
          percentiles are then weighted and added up to a score out of 100.
        </p>
        <p>
          A missing figure is left out, and the remaining weights are scaled so the score still adds
          to 100. A loss-making earnings multiple is not treated as cheap. A company with almost no
          debt is treated as having easy interest cover.
        </p>
        <p>
          If the latest profit flips from several years of losses, or jumps to more than four times
          the recent run rate, margin and profit growth are dropped from the score. The history is
          still on the page so you can see the break.
        </p>
      </div>

      <h2 className="mt-10 font-serif text-3xl">What the bands mean</h2>
      <ul className="mt-4 space-y-2 text-sm leading-6">
        <li><strong>Stands out,</strong> 70 and above. Ahead of this set on the blend we measure.</li>
        <li><strong>Holds up,</strong> 56 to 69. Respectable, without a wide lead.</li>
        <li><strong>Mixed,</strong> 42 to 55. Some strengths, some clear lags.</li>
        <li><strong>Lags peers,</strong> under 42. Weaker than most of this set on the same yardstick.</li>
      </ul>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        First place in a weak set is still first place. The wording on the sector page says so when the
        winning score is ordinary.
      </p>

      <h2 className="mt-10 font-serif text-3xl">Weights</h2>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Shares of the score. They sum to 100. A ratio only moves the score when at least two companies
        in the sector report it.
      </p>
      <Tabs defaultValue="operating" className="mt-5">
        <TabsList>
          {LENSES.map((lens) => (
            <TabsTrigger key={lens.id} value={lens.id}>
              {lens.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {LENSES.map((lens) => (
          <TabsContent key={lens.id} value={lens.id} className="mt-4">
            <p className="text-sm leading-6">{lens.note}</p>
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 font-medium">Ratio</th>
                  <th className="py-2 font-medium">Part</th>
                  <th className="py-2 font-medium">Weight</th>
                  <th className="py-2 font-medium">Direction</th>
                </tr>
              </thead>
              <tbody>
                {weightRows(lens.id).map((row) => (
                  <tr key={row.key} className="border-b border-border/80">
                    <td className="py-2">{row.label}</td>
                    <td className="py-2 text-muted-foreground">{row.pillar}</td>
                    <td className="py-2 tabular-nums">{row.weight}</td>
                    <td className="py-2 text-muted-foreground">{row.direction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TabsContent>
        ))}
      </Tabs>

      <h2 className="mt-10 font-serif text-3xl">What this does not know</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6">
        <li>Gross NPA, provision cover, and the quality of a loan book. Bank ranks use returns and price, not asset quality.</li>
        <li>Order books, product cycles, management, and whether a margin is about to reverse.</li>
        <li>Promoter holding is shown and not scored. Pledge is scored, because a large pledge is a warning on its own.</li>
        <li>Consolidated accounts can include a finance subsidiary. Where that changes the reading, the stock page says so.</li>
      </ul>
      <p className="mt-6 text-sm leading-7 text-muted-foreground">
        None of this is advice to buy or sell a share. It is a way to see which published fundamentals
        look stronger inside a sector, and which claims do not survive the comparison.
      </p>
    </main>
  )
}
