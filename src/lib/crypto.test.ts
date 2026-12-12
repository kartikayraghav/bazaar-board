import assert from "node:assert/strict"
import test from "node:test"
import { aggregateHours, callFromRead, coinFromPayload, liveCandlesFromPayload, LIVE_BARS, paintLivePrice } from "./crypto"

test("a steady uptrend that is not stretched reads buy", () => {
  const call = callFromRead({ price: 105, average: 100, rsi: 58, dayChangePct: 1.4 })
  assert.equal(call.call, "buy")
})

test("a stretched rally reads sell", () => {
  const call = callFromRead({ price: 130, average: 100, rsi: 76, dayChangePct: 4 })
  assert.equal(call.call, "sell")
})

test("price under the average with a weak RSI reads sell", () => {
  const call = callFromRead({ price: 90, average: 100, rsi: 38, dayChangePct: -2 })
  assert.equal(call.call, "sell")
})

test("a mixed chart reads hold", () => {
  const call = callFromRead({ price: 101, average: 100, rsi: 52, dayChangePct: -0.4 })
  assert.equal(call.call, "hold")
})

test("a short chart stays a hold", () => {
  const call = callFromRead({ price: 10, average: null, rsi: null, dayChangePct: null })
  assert.equal(call.call, "hold")
})

test("coinFromPayload keeps the live price and the daily candles", () => {
  const coin = coinFromPayload("BTC-USD", "Bitcoin", {
    chart: {
      result: [
        {
          meta: { regularMarketPrice: 97500.2, regularMarketChangePercent: 1.25, regularMarketTime: 1_700_000_000 },
          timestamp: [1_700_000_000, 1_700_086_400, 1_700_172_800],
          indicators: {
            quote: [
              {
                open: [100, 101, 102],
                high: [101, 102, 103],
                low: [99, 100, 101],
                close: [100, null, 102],
                volume: [10, 11, 12],
              },
            ],
          },
        },
      ],
    },
  })
  assert.equal(coin.price, 97500.2)
  assert.equal(coin.changePct, 1.25)
  assert.equal(coin.candles.length, 2)
  assert.equal(coin.liveCandles.length, 0)
  assert.equal(coin.phase, "none")
  assert.equal(coin.backtest.trades, 0)
})

test("the live chart keeps the last 90 minute bars and the forming candle follows the quote", () => {
  const start = 1_699_999_980
  const timestamps = Array.from({ length: LIVE_BARS + 5 }, (_, index) => start + index * 60)
  const series = (offset: number) => timestamps.map((_, index) => offset + index)
  const payload = {
    chart: {
      result: [
        {
          meta: { regularMarketPrice: 250, regularMarketChangePercent: 2, regularMarketTime: timestamps.at(-1)! + 26 },
          timestamp: [...timestamps, timestamps.at(-1)! + 26],
          indicators: {
            quote: [
              {
                open: [...series(100), 250],
                high: [...series(101), 250],
                low: [...series(99), 250],
                close: [...series(100), 250],
                volume: [...timestamps.map(() => 10), 1],
              },
            ],
          },
        },
      ],
    },
  }
  const candles = liveCandlesFromPayload(payload)
  assert.equal(candles.length, LIVE_BARS)
  assert.equal(candles[0]?.time, timestamps[5])
  assert.equal(candles.at(-1)?.time, timestamps.at(-1))
  const painted = paintLivePrice(candles, 250)
  assert.equal(painted.at(-1)?.close, 250)
  assert.equal(painted.at(-1)?.high, 250)
  assert.equal(painted[0]?.close, candles[0]?.close)
})

test("four-hour candles join each block of hourly bars", () => {
  const start = 1_700_006_400
  const bars = Array.from({ length: 8 }, (_, index) => ({
    time: start + index * 60 * 60,
    open: 100 + index,
    high: 110 + index,
    low: 90 + index,
    close: 105 + index,
    volume: 10,
  }))
  const candles = aggregateHours(bars, 4)
  assert.equal(candles.length, 2)
  assert.equal(candles[0]?.open, 100)
  assert.equal(candles[0]?.close, 108)
  assert.equal(candles[0]?.high, 113)
  assert.equal(candles[0]?.low, 90)
  assert.equal(candles[0]?.volume, 40)
  assert.equal(candles[1]?.open, 104)
})
