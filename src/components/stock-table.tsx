"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { BandPill } from "@/components/band-pill"
import { useLiveQuotes } from "@/components/live-quote"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { inrPrice, signedPct } from "@/lib/format"
import type { BandId } from "@/lib/types"

export type TableCell = {
  key: string
  label: string
  help: string
  text: string
  sort: number | null
}

export type TableRow = {
  symbol: string
  name: string
  score: number | null
  bandId: BandId
  bandLabel: string
  priceText: string
  priceSort: number | null
  changeText: string
  changeUp: boolean | null
  cells: TableCell[]
}

const FILTERS: Array<{ id: "all" | BandId; label: string }> = [
  { id: "all", label: "All" },
  { id: "stands-out", label: "Stands out" },
  { id: "holds-up", label: "Holds up" },
  { id: "mixed", label: "Mixed" },
  { id: "lags", label: "Lags" },
]

export function StockTable({ rows }: { rows: TableRow[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all")
  const [sortKey, setSortKey] = useState("score")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [picked, setPicked] = useState<string[]>([])
  const router = useRouter()

  const symbols = useMemo(() => rows.map((row) => row.symbol), [rows])
  const { quotes, status } = useLiveQuotes(symbols)
  const liveRows = useMemo(() => {
    return rows.map((row) => {
      const quote = quotes[row.symbol.toUpperCase()]
      if (!quote) return row
      return {
        ...row,
        priceText: inrPrice(quote.price),
        priceSort: quote.price,
        changeText: signedPct(quote.changePct),
        changeUp: quote.changePct == null || quote.changePct === 0 ? null : quote.changePct > 0,
      }
    })
  }, [quotes, rows])

  const visible = useMemo(() => {
    const filtered = filter === "all" ? liveRows : liveRows.filter((row) => row.bandId === filter)
    const copy = [...filtered]
    copy.sort((a, b) => compareRows(a, b, sortKey, sortDir))
    return copy
  }, [filter, liveRows, sortDir, sortKey])

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"))
      return
    }
    setSortKey(key)
    setSortDir(key === "name" ? "asc" : "desc")
  }

  function toggleSymbol(symbol: string, checked: boolean) {
    setPicked((current) => {
      if (!checked) return current.filter((item) => item !== symbol)
      if (current.includes(symbol) || current.length >= 4) return current
      return [...current, symbol]
    })
  }

  const headers = rows[0]?.cells ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={filter === item.id ? "default" : "outline"}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <Button
          type="button"
          variant={picked.length >= 2 ? "default" : "outline"}
          disabled={picked.length < 2}
          onClick={() => router.push(`/compare?symbols=${picked.join(",")}`)}
        >
          {picked.length >= 2 ? `Compare ${picked.length}` : "Select 2 to 4"}
        </Button>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-card px-4 py-8 text-sm text-muted-foreground">
          No company in this sector sits in that band.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[920px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-3 py-3" />
                <th className="px-3 py-3">
                  <SortButton label="Company" active={sortKey === "name"} dir={sortDir} onClick={() => toggleSort("name")} />
                </th>
                <th className="px-3 py-3">
                  <SortButton label="Score" active={sortKey === "score"} dir={sortDir} onClick={() => toggleSort("score")} />
                </th>
                <th className="px-3 py-3">
                  <SortButton label="Price" active={sortKey === "price"} dir={sortDir} onClick={() => toggleSort("price")} />
                </th>
                {headers.map((cell) => (
                  <th key={cell.key} className="px-3 py-3">
                    <Tooltip>
                      <TooltipTrigger
                        className="inline-flex"
                        render={
                          <SortButton
                            label={cell.label}
                            active={sortKey === cell.key}
                            dir={sortDir}
                            onClick={() => toggleSort(cell.key)}
                          />
                        }
                      />
                      <TooltipContent>{cell.help}</TooltipContent>
                    </Tooltip>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const checked = picked.includes(row.symbol)
                const disabled = !checked && picked.length >= 4
                return (
                  <tr key={row.symbol} className="border-b border-border/80 last:border-0">
                    <td className="px-3 py-3">
                      <Checkbox
                        checked={checked}
                        disabled={disabled}
                        aria-label={`Compare ${row.name}`}
                        onCheckedChange={(value) => toggleSymbol(row.symbol, value)}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <Link href={`/stock/${row.symbol}`} className="font-medium hover:text-seal">
                        {row.name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{row.symbol}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-serif text-xl tabular-nums leading-none">{row.score ?? "—"}</div>
                      <div className="mt-1">
                        <BandPill id={row.bandId} label={row.bandLabel} />
                      </div>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      <div>{row.priceText}</div>
                      <div
                        className={
                          row.changeUp == null
                            ? "text-xs text-muted-foreground"
                            : row.changeUp
                              ? "text-xs text-good"
                              : "text-xs text-weak"
                        }
                      >
                        {row.changeText}
                      </div>
                    </td>
                    {row.cells.map((cell) => (
                      <td key={cell.key} className="px-3 py-3 tabular-nums whitespace-nowrap">
                        {cell.text}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {status === "ready"
          ? "Prices are the live quote and refresh while this page is open."
          : status === "error"
            ? "Live prices did not load. The figures shown are from the saved snapshot."
            : "Fetching live prices…"}{" "}
        Swipe sideways for every ratio. Tick two to four names to compare them on one page.
      </p>
    </div>
  )
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string
  active: boolean
  dir: "asc" | "desc"
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 text-left hover:text-foreground">
      <span className={active ? "text-foreground" : ""}>{label}</span>
      {active ? <span aria-hidden>{dir === "asc" ? "↑" : "↓"}</span> : null}
    </button>
  )
}

function compareRows(a: TableRow, b: TableRow, key: string, dir: "asc" | "desc") {
  const factor = dir === "asc" ? 1 : -1
  if (key === "name") return a.name.localeCompare(b.name) * factor
  const av = numeric(a, key)
  const bv = numeric(b, key)
  if (av == null && bv == null) return a.name.localeCompare(b.name)
  if (av == null) return 1
  if (bv == null) return -1
  if (av === bv) return a.name.localeCompare(b.name)
  return (av - bv) * factor
}

function numeric(row: TableRow, key: string): number | null {
  if (key === "score") return row.score
  if (key === "price") return row.priceSort
  return row.cells.find((item) => item.key === key)?.sort ?? null
}
