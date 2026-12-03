import { crore } from "@/lib/format"
import type { HistoryPoint } from "@/lib/types"

export function HistoryBars({ history }: { history: HistoryPoint[] }) {
  if (!history.length) {
    return <p className="text-sm text-muted-foreground">No yearly sales and profit series in this snapshot.</p>
  }
  const peak = Math.max(
    1,
    ...history.flatMap((point) => [Math.abs(point.revenue ?? 0), Math.abs(point.profit ?? 0)]),
  )

  return (
    <div>
      <div className="mb-2 grid grid-cols-[3.5rem_1fr_5.5rem_5.5rem] gap-2 text-[11px] uppercase tracking-wide text-muted-foreground">
        <span>Year</span>
        <span>Scale</span>
        <span className="text-right">Sales</span>
        <span className="text-right">Profit</span>
      </div>
      <div className="space-y-3">
        {history.map((point) => (
          <div key={point.year} className="grid grid-cols-[3.5rem_1fr_5.5rem_5.5rem] items-center gap-2">
            <div className="text-xs tabular-nums text-muted-foreground">{point.year.replace("FY20", "'")}</div>
            <div className="space-y-1">
              <Meter width={Math.abs(point.revenue ?? 0) / peak} tone="bg-foreground/75" />
              <Meter width={Math.abs(point.profit ?? 0) / peak} tone={(point.profit ?? 0) < 0 ? "bg-weak" : "bg-seal"} />
            </div>
            <div className="text-right text-xs tabular-nums">{crore(point.revenue)}</div>
            <div className={`text-right text-xs tabular-nums ${(point.profit ?? 0) < 0 ? "text-weak" : ""}`}>
              {crore(point.profit)}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Upper bar is sales, lower bar is net profit. A red profit bar is a loss. Figures are crores of rupees.
      </p>
    </div>
  )
}

function Meter({ width, tone }: { width: number; tone: string }) {
  return (
    <div className="h-1.5 rounded-full bg-muted">
      <div className={`h-1.5 rounded-full ${tone}`} style={{ width: `${Math.max(width > 0 ? 2 : 0, Math.round(width * 100))}%` }} />
    </div>
  )
}
