export type Session = "open" | "closed"

/** NSE cash session, Monday to Friday, 9:15–15:30 India time. Holidays are not listed. */
export function nseSession(now = new Date()): Session {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now)
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? ""
  const weekday = value("weekday")
  if (weekday === "Sat" || weekday === "Sun") return "closed"
  const minutes = Number(value("hour")) * 60 + Number(value("minute"))
  if (!Number.isFinite(minutes)) return "closed"
  if (minutes >= 9 * 60 + 15 && minutes <= 15 * 60 + 30) return "open"
  return "closed"
}
