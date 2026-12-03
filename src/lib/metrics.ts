import type { Lens, RawStock } from "@/lib/types"
import { crore, inrPrice, multiple, pct, times } from "@/lib/format"

export type MetricKey = keyof Pick<
  RawStock,
  | "pe"
  | "pb"
  | "roe"
  | "roce"
  | "roa"
  | "opm"
  | "npm"
  | "financingMargin"
  | "salesCagr3y"
  | "profitCagr3y"
  | "debtToEquity"
  | "interestCoverage"
  | "dividendYield"
  | "promoterPct"
  | "pledgePct"
  | "marketCapCr"
  | "price"
>

export type MetricInfo = {
  key: MetricKey
  label: string
  short: string
  help: string
  format: (value: number | null) => string
}

export const METRICS: Record<MetricKey, MetricInfo> = {
  price: {
    key: "price",
    label: "Price",
    short: "Price",
    help: "Last traded price. Day change, when shown, is from the same quote.",
    format: inrPrice,
  },
  marketCapCr: {
    key: "marketCapCr",
    label: "Market cap",
    short: "Mkt cap",
    help: "Value of the company's shares, in crores of rupees.",
    format: crore,
  },
  pe: {
    key: "pe",
    label: "Price to earnings",
    short: "P/E",
    help: "What you pay for one rupee of earnings. Compared only with peers. A loss is not treated as a cheap stock.",
    format: (value) => multiple(value, 1),
  },
  pb: {
    key: "pb",
    label: "Price to book",
    short: "P/B",
    help: "Price divided by book value per share. Banks are commonly read on this, next to the return they earn.",
    format: (value) => multiple(value, 2),
  },
  roe: {
    key: "roe",
    label: "Return on equity",
    short: "ROE",
    help: "Profit as a percentage of shareholder funds. Higher means the business earns more on the capital owners have left in it.",
    format: (value) => pct(value, 1),
  },
  roce: {
    key: "roce",
    label: "Return on capital employed",
    short: "ROCE",
    help: "Operating return on the capital tied up in the business. Left out of the bank score, where this ratio misleads.",
    format: (value) => pct(value, 1),
  },
  roa: {
    key: "roa",
    label: "Return on assets",
    short: "ROA",
    help: "Profit divided by total assets. For a lender, this is the cleaner quality test.",
    format: (value) => pct(value, 2),
  },
  opm: {
    key: "opm",
    label: "Operating margin",
    short: "OPM",
    help: "Operating profit as a percentage of sales, for the latest March year.",
    format: (value) => pct(value, 0),
  },
  npm: {
    key: "npm",
    label: "Net margin",
    short: "Net margin",
    help: "Net profit as a percentage of sales or revenue, for the latest March year.",
    format: (value) => pct(value, 1),
  },
  financingMargin: {
    key: "financingMargin",
    label: "Financing margin",
    short: "Fin. margin",
    help: "What remains of a lender's revenue after interest cost, as a percentage.",
    format: (value) => pct(value, 0),
  },
  salesCagr3y: {
    key: "salesCagr3y",
    label: "Sales growth, 3 years",
    short: "Sales 3Y",
    help: "Compounded growth in sales or revenue over three years.",
    format: (value) => pct(value, 0),
  },
  profitCagr3y: {
    key: "profitCagr3y",
    label: "Profit growth, 3 years",
    short: "Profit 3Y",
    help: "Compounded growth in net profit over three years.",
    format: (value) => pct(value, 0),
  },
  debtToEquity: {
    key: "debtToEquity",
    label: "Debt to equity",
    short: "D/E",
    help: "Borrowings divided by equity. Ignored for banks, because deposits are not the same kind of debt. For NBFCs it is compared only with other NBFCs.",
    format: (value) => (value == null ? "—" : value.toFixed(2)),
  },
  interestCoverage: {
    key: "interestCoverage",
    label: "Interest cover",
    short: "Int. cover",
    help: "Operating profit divided by interest. Higher means profit covers the interest bill more easily.",
    format: times,
  },
  dividendYield: {
    key: "dividendYield",
    label: "Dividend yield",
    short: "Div. yield",
    help: "Dividends over the last year as a percentage of the price.",
    format: (value) => pct(value, 2),
  },
  promoterPct: {
    key: "promoterPct",
    label: "Promoter holding",
    short: "Promoter",
    help: "Share of the company held by the promoter group. Shown for context. It is not part of the score.",
    format: (value) => pct(value, 1),
  },
  pledgePct: {
    key: "pledgePct",
    label: "Promoter pledge",
    short: "Pledge",
    help: "Share capital pledged by promoters. A high pledge is a warning, not a footnote.",
    format: (value) => pct(value, 1),
  },
}

export const TABLE_KEYS: Record<Lens, MetricKey[]> = {
  operating: [
    "pe",
    "roe",
    "roce",
    "npm",
    "salesCagr3y",
    "profitCagr3y",
    "debtToEquity",
    "dividendYield",
    "pledgePct",
  ],
  bank: ["pe", "pb", "roe", "roa", "profitCagr3y", "salesCagr3y", "dividendYield", "pledgePct"],
  nbfc: [
    "pe",
    "roe",
    "roa",
    "financingMargin",
    "profitCagr3y",
    "debtToEquity",
    "dividendYield",
    "pledgePct",
  ],
}

export const DETAIL_KEYS: Record<Lens, MetricKey[]> = {
  operating: [
    "marketCapCr",
    "pe",
    "pb",
    "roe",
    "roce",
    "opm",
    "npm",
    "salesCagr3y",
    "profitCagr3y",
    "debtToEquity",
    "interestCoverage",
    "dividendYield",
    "promoterPct",
    "pledgePct",
  ],
  bank: [
    "marketCapCr",
    "pe",
    "pb",
    "roe",
    "roa",
    "salesCagr3y",
    "profitCagr3y",
    "dividendYield",
    "promoterPct",
    "pledgePct",
  ],
  nbfc: [
    "marketCapCr",
    "pe",
    "pb",
    "roe",
    "roa",
    "financingMargin",
    "salesCagr3y",
    "profitCagr3y",
    "debtToEquity",
    "dividendYield",
    "promoterPct",
    "pledgePct",
  ],
}
