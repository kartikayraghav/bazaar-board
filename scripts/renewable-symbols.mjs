/** Pure-play renewable names. Mixed utilities such as NTPC stay in Power. */
export const RENEWABLE_SECTOR = "Renewable energy"

const SYMBOLS = [
  "ACMESOLAR",
  "ADANIGREEN",
  "BORORENEW",
  "CLEANMAX",
  "EMMVEE",
  "ENERGYDEV",
  "GREENPOWER",
  "INA",
  "INDOWIND",
  "INOXGREEN",
  "INOXWIND",
  "IREDA",
  "JNPR",
  "KARMAENG",
  "KPEL",
  "KPIGREEN",
  "NHPC",
  "NTPCGREEN",
  "ONIXSOLAR",
  "PREMIERENE",
  "SAATVIKGL",
  "SERVOTECH",
  "SJVN",
  "SOLARWORLD",
  "SURANASOL",
  "SUZLON",
  "SWSOLAR",
  "UEL",
  "UTLSOLAR",
  "VIKRAMSOLR",
  "WAAREEENER",
  "WAAREEINDO",
  "WAAREERTL",
  "WEBELSOLAR",
]

const SET = new Set(SYMBOLS)

export function assignRenewable(stocks) {
  let moved = 0
  for (const stock of stocks) {
    if (!SET.has(stock.symbol)) continue
    stock.sector = RENEWABLE_SECTOR
    stock.sectorSlug = "renewable-energy"
    moved += 1
  }
  return moved
}
