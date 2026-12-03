export function num(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—"
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function pct(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—"
  return `${num(value, digits)}%`
}

export function inrPrice(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—"
  const digits = value >= 1000 ? 0 : 2
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export function crore(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—"
  if (Math.abs(value) >= 100000) {
    return `₹${num(value / 100000, 2)} L cr`
  }
  if (Math.abs(value) >= 1000) {
    return `₹${num(value / 1000, 1)}k cr`
  }
  return `₹${num(value, 0)} cr`
}

export function multiple(value: number | null | undefined, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return "—"
  return `${num(value, digits)}×`
}

export function times(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—"
  const digits = Math.abs(value) >= 20 ? 0 : 1
  return `${num(value, digits)}×`
}

export function signedPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—"
  const sign = value > 0 ? "+" : ""
  return `${sign}${num(value, 2)}%`
}

export function ordinal(rank: number): string {
  const mod100 = rank % 100
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`
  switch (rank % 10) {
    case 1:
      return `${rank}st`
    case 2:
      return `${rank}nd`
    case 3:
      return `${rank}rd`
    default:
      return `${rank}th`
  }
}

export function snapshotWhen(iso: string): string {
  if (!iso) return "Not pulled yet"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "Not pulled yet"
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date)
  return `${formatted} IST`
}

export function sharesCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—"
  if (Math.abs(value) >= 1_00_00_000) return `${num(value / 1_00_00_000, 2)} Cr`
  if (Math.abs(value) >= 1_00_000) return `${num(value / 1_00_000, 2)} L`
  return num(value, 0)
}

export function istClock(unixSeconds: number | null | undefined): string {
  if (unixSeconds == null || !Number.isFinite(unixSeconds)) return "—"
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date(unixSeconds * 1000))
  return `${formatted} IST`
}

export function yearPhrase(label: string | null): string {
  if (!label) return "the latest reported year"
  const match = label.match(/(\d{4})/)
  return match ? `FY${match[1]}` : label
}
