"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { TradingChart } from "@/components/trading-chart"
import { buttonVariants } from "@/components/ui/button"
import { CHART_FRAMES, type ChartFrameId } from "@/lib/chart-frames"
import type { CryptoBoard, CryptoCoin, LiveChart, MarketNews, Phase } from "@/lib/crypto"
import { istClock, signedPct } from "@/lib/format"
import { cn } from "@/lib/utils"

const PHASE_TONE: Record<Phase, string> = {
  accumulation: "bg-good-bg text-good",
  manipulation: "bg-hold-bg text-hold",
  distribution: "bg-weak-bg text-weak",
  none: "bg-muted text-muted-foreground",
}

const PHASE_LABEL: Record<Phase, string> = {
  accumulation: "Accumulation",
  manipulation: "Manipulation",
  distribution: "Distribution",
  none: "No setup",
}

export function CryptoLocked() {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <p className="text-xs uppercase tracking-[0.18em] text-seal">Crypto</p>
      <h2 className="mt-3 font-serif text-4xl tracking-tight">Sign in to see the crypto insights.</h2>
      <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
        A live one-minute chart, the 50 and 200 day averages, and the news calendar open after you sign in.
      </p>
      <Link href="/sign-in?redirect_url=/?market=crypto" className={cn(buttonVariants(), "mt-6 h-9 px-4")}>
        Sign in
      </Link>
    </section>
  )
}

export function CryptoBoardView({ initial }: { initial: CryptoBoard }) {
  const [board, setBoard] = useState(initial)
  const [symbol, setSymbol] = useState(initial.coins[0]?.symbol ?? "")
  const [note, setNote] = useState("")
  const coin = board.coins.find((item) => item.symbol === symbol) ?? board.coins[0]

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (document.hidden) return
      try {
        const response = await fetch("/api/crypto", { cache: "no-store" })
        if (response.status === 401) {
          if (!cancelled) setNote("Sign in again to keep the crypto insights open.")
          return
        }
        if (!response.ok) throw new Error(String(response.status))
        const next = (await response.json()) as CryptoBoard
        if (!cancelled) {
          setBoard((current) => ({
            ...next,
            coins: next.coins.map((coin) => {
              const previous = current.coins.find((item) => item.symbol === coin.symbol)
              if (!previous || previous.liveCandles.length === 0) return coin
              return {
                ...coin,
                price: previous.price ?? coin.price,
                changePct: previous.changePct ?? coin.changePct,
                time: previous.time ?? coin.time,
                liveCandles: previous.liveCandles,
              }
            }),
          }))
          setNote("")
        }
      } catch {
        if (!cancelled) setNote("The latest refresh did not arrive. The chart is the last one loaded.")
      }
    }
    const timer = window.setInterval(() => void load(), 180000)
    const onVisible = () => {
      if (!document.hidden) void load()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])

  return (
    <section>
      <p className="text-xs uppercase tracking-[0.18em] text-seal">Crypto</p>
      <h2 className="mt-3 max-w-3xl font-serif text-4xl tracking-tight sm:text-5xl">Live charts and a trade plan.</h2>
      <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
        Choose 1m, 5m, 15m, 1H, 4H, or 1D on the chart. Drag to move and scroll to zoom. The 1D chart draws the 50 and 200 day averages as support and resistance. Green news leans toward buying, red toward selling pressure, and orange is neutral. The latest release is at the top.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        {board.asOf ? `Live quote ${istClock(board.asOf)}` : "Waiting for a live quote"} · chart refreshes every 15 seconds · Forex Factory calendar, latest first
      </p>
      {note ? <p className="mt-3 text-sm text-muted-foreground">{note}</p> : null}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {board.coins.map((item) => (
              <button
                key={item.symbol}
                type="button"
                aria-pressed={item.symbol === coin?.symbol}
                onClick={() => setSymbol(item.symbol)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-sm",
                  item.symbol === coin?.symbol ? "border-foreground bg-card" : "border-border text-muted-foreground",
                )}
              >
                {item.name}
              </button>
            ))}
          </div>
          {coin ? <CoinDesk coin={coin} /> : null}
        </div>
        <NewsColumn news={board.news} />
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        The plan and the backtest are a chart study. They are not a recommendation to buy, sell, or hold any coin.
      </p>
    </section>
  )
}

function CoinDesk({ coin }: { coin: CryptoCoin }) {
  const [frame, setFrame] = useState<ChartFrameId>("1m")
  const [loaded, setLoaded] = useState<{ symbol: string; frame: ChartFrameId; candles: LiveChart["liveCandles"] } | null>(null)
  const [quote, setQuote] = useState({ price: coin.price, changePct: coin.changePct })
  const active = CHART_FRAMES.find((item) => item.id === frame) ?? CHART_FRAMES[0]
  const candles = loaded && loaded.symbol === coin.symbol && loaded.frame === frame ? loaded.candles : []
  const shown = loaded?.symbol === coin.symbol ? quote : { price: coin.price, changePct: coin.changePct }
  const latest = candles.at(-1)
  const up = (shown.changePct ?? 0) >= 0
  const daily = frame === "1d"

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (document.hidden) return
      try {
        const response = await fetch(`/api/crypto/live?symbol=${encodeURIComponent(coin.symbol)}&frame=${frame}`, { cache: "no-store" })
        if (!response.ok) return
        const chart = (await response.json()) as LiveChart
        if (cancelled || chart.frame !== frame || chart.liveCandles.length < 2) return
        setQuote({ price: chart.price, changePct: chart.changePct })
        setLoaded({ symbol: chart.symbol, frame: chart.frame, candles: chart.liveCandles })
      } catch {
        // The next tick tries this timeframe again.
      }
    }
    void load()
    const timer = window.setInterval(() => void load(), daily ? 120000 : 15000)
    const onVisible = () => {
      if (!document.hidden) void load()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [coin.symbol, frame, daily])

  return (
    <article className="mt-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-3xl tracking-tight">{coin.name}</h3>
          <p className="text-sm text-muted-foreground">
            {coin.symbol.replace("-USD", "")} · {active.label}
          </p>
        </div>
        <span className={cn("rounded-full px-2 py-1 text-[11px] font-medium uppercase tracking-wide", PHASE_TONE[coin.phase])}>
          {PHASE_LABEL[coin.phase]}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="font-serif text-3xl tabular-nums tracking-tight">{usdPrice(shown.price)}</p>
        <p className={up ? "text-sm text-good" : "text-sm text-weak"}>{signedPct(coin.changePct)}</p>
        {latest ? (
          <p className="text-xs text-muted-foreground">
            O {usdPrice(latest.open)} · H {usdPrice(latest.high)} · L {usdPrice(latest.low)} · C {usdPrice(latest.close)}
          </p>
        ) : null}
      </div>
      <div className="mt-4 flex gap-1 overflow-x-auto" role="group" aria-label="Chart timeframe">
        {CHART_FRAMES.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === frame}
            onClick={() => setFrame(item.id)}
            className={cn(
              "shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium",
              item.id === frame ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {candles.length >= 2 ? (
        <TradingChart
          key={`${coin.symbol}-${frame}`}
          candles={candles}
          height={daily ? 460 : 420}
          intraday={!daily}
          showMovingAverages={daily}
          support={daily ? coin.support : null}
          resistance={daily ? coin.resistance : null}
          resistanceOverhead={daily ? coin.resistanceOverhead : false}
          livePrice={shown.price}
          label={`${coin.name} ${active.label} chart. Green candles closed up, red candles closed down, and volume sits underneath.`}
        />
      ) : (
        <div className="mt-4 h-[420px] rounded-md bg-muted" />
      )}
      {daily ? null : (
        <TradingChart
          key={`${coin.symbol}-daily`}
          candles={coin.candles}
          height={260}
          intraday={false}
          showMovingAverages
          support={coin.support}
          resistance={coin.resistance}
          resistanceOverhead={coin.resistanceOverhead}
          label={`${coin.name} daily chart with the 50 and 200 day averages.`}
        />
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Stat label="50 DMA" value={usdPrice(coin.sma50)} />
        <Stat label="200 DMA" value={usdPrice(coin.sma200)} />
        <Stat label={`Support · ${coin.supportName}`} value={usdPrice(coin.support)} />
        <Stat label={`Resistance · ${coin.resistanceName}`} value={coin.resistanceOverhead ? usdPrice(coin.resistance) : "No DMA overhead"} />
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">
        {coin.volumeContracting
          ? `Volume is contracting${coin.volumeRatio != null ? ` (${Math.round(coin.volumeRatio * 100)}% of the prior month)` : ""}.`
          : "Volume is not contracting."}
      </p>
      <h4 className="mt-5 font-medium">Future plan</h4>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{coin.suggestion}</p>
      <BacktestPanel coin={coin} />
    </article>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 tabular-nums">{value}</dd>
    </div>
  )
}

function BacktestPanel({ coin }: { coin: CryptoCoin }) {
  const result = coin.backtest
  return (
    <div className="mt-5 border-t border-border pt-4">
      <h4 className="font-medium">Backtest, last two years</h4>
      {result.trades === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">Not enough completed cases in this window.</p>
      ) : (
        <>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {result.trades} non-overlapping trades, held 10 trading days. {result.wins} finished higher for the plan, {result.losses} did not.
            Average result {signedPct(result.averageReturnPct)}.
          </p>
          <ul className="mt-3 space-y-2">
            {result.cases.map((item) => (
              <li key={`${item.time}-${item.side}`} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span>
                  {dayLabel(item.time)} · {PHASE_LABEL[item.phase]} {item.side}
                </span>
                <span className={item.returnPct >= 0 ? "tabular-nums text-good" : "tabular-nums text-weak"}>{signedPct(item.returnPct)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

const NEWS_TONE = {
  buy: { card: "border-l-[#089981] bg-[#e7f6f2]", pill: "bg-[#089981] text-white", label: "Buying" },
  sell: { card: "border-l-[#f23645] bg-[#fdecee]", pill: "bg-[#f23645] text-white", label: "Selling pressure" },
  neutral: { card: "border-l-[#e08a00] bg-[#fff4e5]", pill: "bg-[#e08a00] text-white", label: "Neutral" },
} as const

function NewsColumn({ news }: { news: MarketNews[] }) {
  return (
    <aside className="rounded-xl border border-border bg-card p-4 lg:sticky lg:top-4">
      <h3 className="font-serif text-2xl tracking-tight">Live news</h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Latest release at the top. Green is buying. Red is selling pressure. Orange is neutral.
      </p>
      {news.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">The calendar did not load.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {news.map((item, index) => {
            const tone = NEWS_TONE[item.bias] ?? NEWS_TONE.neutral
            return (
              <li key={`${item.when}-${item.currency}-${item.title}-${index}`} className={cn("rounded-md border border-border border-l-4 px-3 py-3", tone.card)}>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className={cn("rounded-full px-2 py-0.5 font-medium", tone.pill)}>{tone.label}</span>
                  <span>
                    {eventWhen(item.when)} · {item.currency} · {item.impact}
                  </span>
                </p>
                <p className="mt-2 text-sm font-medium">{item.title}</p>
                {item.forecast || item.previous ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Forecast {item.forecast || "—"} · Previous {item.previous || "—"}
                  </p>
                ) : null}
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.effect}</p>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}

function usdPrice(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "—"
  const digits = value >= 1000 ? 0 : value >= 1 ? 2 : 4
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`
}

function dayLabel(unixSeconds: number) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(
    new Date(unixSeconds * 1000),
  )
}

function eventWhen(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)
}
