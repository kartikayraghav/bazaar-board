export const CHART_FRAMES = [
  { id: "1m", label: "1m", range: "1d", interval: "1m", bars: 90, intraday: true },
  { id: "5m", label: "5m", range: "5d", interval: "5m", bars: 240, intraday: true },
  { id: "15m", label: "15m", range: "5d", interval: "15m", bars: 192, intraday: true },
  { id: "1h", label: "1H", range: "1mo", interval: "60m", bars: 240, intraday: true },
  { id: "4h", label: "4H", range: "3mo", interval: "60m", bars: 180, intraday: true, hours: 4 },
  { id: "1d", label: "1D", range: "2y", interval: "1d", bars: 180, intraday: false },
] as const

export type ChartFrameId = (typeof CHART_FRAMES)[number]["id"]

export function chartFrame(id: string) {
  return CHART_FRAMES.find((frame) => frame.id === id) ?? null
}
