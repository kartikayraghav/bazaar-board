import { auth } from "@clerk/nextjs/server"
import { connection } from "next/server"
import { chartFrame } from "@/lib/chart-frames"
import { loadLiveChart } from "@/lib/crypto"

export async function GET(request: Request) {
  await connection()
  const { userId } = await auth()
  if (!userId) {
    return Response.json({ error: "Sign in to see crypto insights." }, { status: 401 })
  }
  const url = new URL(request.url)
  const symbol = url.searchParams.get("symbol") ?? ""
  const frame = chartFrame(url.searchParams.get("frame") ?? "1m")
  if (!frame) return Response.json({ error: "That timeframe is not on the chart." }, { status: 404 })
  const chart = await loadLiveChart(symbol, frame.id)
  if (!chart) return Response.json({ error: "That coin is not on the board." }, { status: 404 })
  return Response.json(chart)
}
