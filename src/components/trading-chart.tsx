"use client"

import { useEffect, useRef } from "react"
import type { IChartApi, IPriceLine, ISeriesApi, UTCTimestamp } from "lightweight-charts"
import type { ChartCandle } from "@/lib/crypto"

const UP = "#089981"
const DOWN = "#f23645"
const GRID = "#e7dccb"
const SCALE = "#5e564e"
const DMA50 = "#1f4f6b"
const DMA200 = "#1c1612"

type ChartView = {
  candles: ChartCandle[]
  showMovingAverages: boolean
  support: number | null
  resistance: number | null
  resistanceOverhead: boolean
  livePrice: number | null
  intraday: boolean
}

type ChartBundle = {
  chart: IChartApi
  candles: ISeriesApi<"Candlestick">
  volume: ISeriesApi<"Histogram">
  sma50: ISeriesApi<"Line"> | null
  sma200: ISeriesApi<"Line"> | null
  lines: IPriceLine[]
  fitted: boolean
}

export function TradingChart({
  candles,
  height,
  intraday,
  showMovingAverages = false,
  support = null,
  resistance = null,
  resistanceOverhead = false,
  livePrice = null,
  label,
}: {
  candles: ChartCandle[]
  height: number
  intraday: boolean
  showMovingAverages?: boolean
  support?: number | null
  resistance?: number | null
  resistanceOverhead?: boolean
  livePrice?: number | null
  label: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const bundle = useRef<ChartBundle | null>(null)
  const view = useRef<ChartView>({ candles, showMovingAverages, support, resistance, resistanceOverhead, livePrice, intraday })
  view.current = { candles, showMovingAverages, support, resistance, resistanceOverhead, livePrice, intraday }

  useEffect(() => {
    const element = host.current
    if (!element) return
    let cancelled = false

    void import("lightweight-charts").then((charts) => {
      if (cancelled || !host.current) return
      const last = view.current.candles.at(-1)?.close ?? 1
      const chart = charts.createChart(host.current, {
        autoSize: true,
        layout: {
          background: { type: charts.ColorType.Solid, color: "transparent" },
          textColor: SCALE,
          fontFamily: "var(--font-outfit), sans-serif",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: GRID },
          horzLines: { color: GRID },
        },
        crosshair: { mode: charts.CrosshairMode.Normal },
        rightPriceScale: { borderColor: GRID },
        timeScale: { borderColor: GRID, timeVisible: view.current.intraday, secondsVisible: false },
        localization: {
          locale: "en-IN",
          timeFormatter: (time: unknown) => formatScaleTime(time, view.current.intraday),
        },
        handleScroll: true,
        handleScale: true,
      })
      const candleSeries = chart.addSeries(charts.CandlestickSeries, {
        upColor: UP,
        downColor: DOWN,
        borderUpColor: UP,
        borderDownColor: DOWN,
        wickUpColor: UP,
        wickDownColor: DOWN,
        priceFormat: priceFormat(last),
      })
      const volumeSeries = chart.addSeries(charts.HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
        priceLineVisible: false,
        lastValueVisible: false,
      })
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.78, bottom: 0 } })
      chart.priceScale("right").applyOptions({ scaleMargins: { top: 0.08, bottom: 0.24 } })
      const sma50 = view.current.showMovingAverages
        ? chart.addSeries(charts.LineSeries, {
            color: DMA50,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          })
        : null
      const sma200 = view.current.showMovingAverages
        ? chart.addSeries(charts.LineSeries, {
            color: DMA200,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          })
        : null
      const next = { chart, candles: candleSeries, volume: volumeSeries, sma50, sma200, lines: [], fitted: false }
      bundle.current = next
      paint(next, view.current, charts.LineStyle.Dashed)
    })

    return () => {
      cancelled = true
      bundle.current?.chart.remove()
      bundle.current = null
    }
  }, [intraday, showMovingAverages])

  useEffect(() => {
    const current = bundle.current
    if (!current) return
    void import("lightweight-charts").then((charts) => {
      if (bundle.current !== current) return
      paint(current, view.current, charts.LineStyle.Dashed)
    })
  }, [candles, support, resistance, resistanceOverhead, livePrice])

  return (
    <div className="mt-4">
      <div ref={host} style={{ height }} role="img" aria-label={label} />
      <p className="mt-2 text-xs text-muted-foreground">Drag to move. Scroll to zoom. {label}</p>
    </div>
  )
}

function paint(bundle: ChartBundle, view: ChartView, dashed: number) {
  const rows = uniqueBars(view.candles)
  bundle.candles.setData(
    rows.map((bar) => ({
      time: bar.time as UTCTimestamp,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    })),
  )
  bundle.volume.setData(
    rows.map((bar) => ({
      time: bar.time as UTCTimestamp,
      value: bar.volume,
      color: bar.close >= bar.open ? "rgba(8, 153, 129, 0.45)" : "rgba(242, 54, 69, 0.45)",
    })),
  )
  if (view.showMovingAverages && bundle.sma50 && bundle.sma200) {
    bundle.sma50.setData(linePoints(rows, "sma50"))
    bundle.sma200.setData(linePoints(rows, "sma200"))
  }
  for (const line of bundle.lines) bundle.candles.removePriceLine(line)
  const next: IPriceLine[] = []
  if (view.support != null) next.push(levelLine(bundle, view.support, UP, "Support", dashed))
  if (view.resistanceOverhead && view.resistance != null) next.push(levelLine(bundle, view.resistance, DOWN, "Resistance", dashed))
  if (view.livePrice != null) next.push(levelLine(bundle, view.livePrice, SCALE, "Live", dashed))
  bundle.lines = next
  if (rows.length >= 2 && !bundle.fitted) {
    bundle.chart.timeScale().fitContent()
    bundle.fitted = true
  }
}

function levelLine(bundle: ChartBundle, price: number, color: string, title: string, dashed: number) {
  return bundle.candles.createPriceLine({
    price,
    color,
    lineWidth: 1,
    lineStyle: dashed,
    axisLabelVisible: true,
    title,
  })
}

function linePoints(rows: ChartCandle[], field: "sma50" | "sma200") {
  return rows.flatMap((bar) => {
    const value = bar[field]
    if (value == null) return []
    return [{ time: bar.time as UTCTimestamp, value }]
  })
}

function uniqueBars(candles: ChartCandle[]) {
  const byTime = new Map<number, ChartCandle>()
  for (const candle of candles) byTime.set(candle.time, candle)
  return [...byTime.values()].sort((a, b) => a.time - b.time)
}

function priceFormat(price: number) {
  if (price >= 1000) return { type: "price" as const, precision: 0, minMove: 1 }
  if (price >= 1) return { type: "price" as const, precision: 2, minMove: 0.01 }
  return { type: "price" as const, precision: 4, minMove: 0.0001 }
}

function formatScaleTime(time: unknown, intraday: boolean) {
  const seconds = typeof time === "number" ? time : 0
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "short",
    day: "numeric",
    ...(intraday ? { hour: "numeric", minute: "2-digit", hour12: true } : { year: "2-digit" }),
  }).format(new Date(seconds * 1000))
}
