export type CallId = "buy" | "hold" | "sell" | "none"

export type StockCall = {
  symbol: string
  id: CallId
  label: string
  reason: string
}

export type CallInput = {
  symbol: string
  name: string
  score: number | null
}

const LABELS: Record<CallId, string> = {
  buy: "Buy",
  hold: "Hold",
  sell: "Sell",
  none: "No call",
}

function call(id: CallId, symbol: string, reason: string): StockCall {
  return { symbol, id, label: LABELS[id], reason }
}

/** Rank a basket. A buy has to stand out in its own industry, not merely be the least weak name here. */
export function compareCalls(items: CallInput[]): StockCall[] {
  const scores = items.flatMap((item) => (item.score == null ? [] : [item.score]))
  const best = scores.length ? Math.max(...scores) : null
  const alone = scores.length < 2

  return items.map((item) => {
    if (item.score == null || best == null) {
      return call(
        "none",
        item.symbol,
        `${item.name} does not have enough ratios or price history for a call.`,
      )
    }
    const gap = best - item.score
    if (item.score >= 70 && (alone || gap <= 3)) {
      return call(
        "buy",
        item.symbol,
        alone
          ? `${item.name} stands out against its own industry, so the call is buy.`
          : `${item.name} stands out against its own industry and leads this basket.`,
      )
    }
    if (item.score >= 70) {
      return call(
        "hold",
        item.symbol,
        `${item.name} stands out on its own, but it trails the leader of this basket by ${gap} points.`,
      )
    }
    if (item.score >= 56) {
      return call(
        "hold",
        item.symbol,
        `${item.name} holds up against its industry. In this basket it is not ahead enough to buy, and not weak enough to sell.`,
      )
    }
    if (item.score < 42 || gap >= 15) {
      const why =
        item.score < 42
          ? `${item.name} lags its own industry.`
          : `${item.name} trails the strongest name in this basket by ${gap} points.`
      return call("sell", item.symbol, why)
    }
    return call(
      "hold",
      item.symbol,
      `${item.name} is mixed against its industry. It is close enough to the others here that this is a hold, not a sale.`,
    )
  })
}

export function compareHeadline(items: CallInput[], calls: StockCall[]): string {
  const nameOf = new Map(items.map((item) => [item.symbol, item.name]))
  const groups: Array<{ id: CallId; verb: string }> = [
    { id: "buy", verb: "Buy" },
    { id: "hold", verb: "Hold" },
    { id: "sell", verb: "Sell" },
  ]
  const sentences = groups.flatMap(({ id, verb }) => {
    const names = calls.filter((item) => item.id === id).map((item) => nameOf.get(item.symbol) ?? item.symbol)
    if (!names.length) return []
    return [`${verb} ${names.join(", ")}.`]
  })
  if (!sentences.length) return "None of these shares has enough data for a call."
  return sentences.join(" ")
}
