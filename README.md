# Bazaar Board

A desk for Indian listed companies. It groups every NSE equity by industry, scores each share against that industry, and says why.

The score is 60% fundamentals and 40% the chart. Fundamentals use return on capital, the latest quarter’s sales and profit change, the earnings multiple, and the dividend yield. The chart uses the 50-day and 200-day averages, the three-month and six-month price change, RSI, and where the price sits in the year’s range. Financial companies are not scored on return on capital. A share is only compared with the others in its own industry.

Banks are scored as banks. A software company is not compared with a steel company. The verdict is a reading of published numbers, not a recommendation to buy or sell.

## What you can do

- **Sectors.** The home screen is every NSE industry, including healthcare and renewable energy. Each card names who stands out and shows the fundamental score next to the chart score.
- **All shares.** The full equity list, with a live price and a written reason under each name.
- **A company.** Open any share for the full breakdown: which figures helped the score, and which held it back.
- **Compare.** In the top menu, add up to six shares. The page calls buy, hold, or sell for that basket. A buy has to stand out in its own industry.
- **Method.** The weights, the bands, and what is left out of the score.
- **Fundamental read.** A smaller researched set, linked from the bottom of the home screen, with a deeper peer score inside its own sector.

Seventy and above is **Stands out**. 56 to 69 **Holds up**. 42 to 55 **Mixed**. Under 42 **Lags peers**.

## Run it

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:4317.

To run the production build:

```bash
npm run build
npm start
```

That server uses the same port, 4317.

## Tests

```bash
npm test
```

## Where the figures come from

These files are already in the project, so the app runs without fetching them again.

| File | What it is |
| --- | --- |
| `src/data/listings.json` | The NSE equity list, with an industry on each share |
| `src/data/ratios.json` | Industry-screen ratios used for the fundamental half of the score |
| `src/data/technicals.json` | One year of daily prices, reduced to the chart readings |
| `src/data/universe.json` | The researched set: sectors and symbols |
| `src/data/snapshot.json` | Fundamentals for that researched set |

Prices on All shares and on each company come from Yahoo Finance while the page is open. They are not stored in the repo.

Rebuild the stored files when you want a fresher copy:

```bash
npm run listings     # NSE list and industries
npm run ratios       # fundamental ratios from industry screens
npm run technicals   # chart readings from a year of daily prices
npm run refresh      # deeper snapshot for the researched set
```

Those commands call Screener and Yahoo Finance. A run can take a while, and a rate limit means some pages are retried.
