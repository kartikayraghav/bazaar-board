"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

export function MarketSections({
  indian,
  crypto,
}: {
  indian: React.ReactNode
  crypto: React.ReactNode
}) {
  const [section, setSection] = useState<"indian" | "crypto">("indian")

  useEffect(() => {
    const market = new URLSearchParams(window.location.search).get("market")
    if (market === "crypto") setSection("crypto")
  }, [])

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SectionButton
          active={section === "indian"}
          kicker="Indian market"
          title="NSE shares"
          detail="Every industry, with the names that stand out."
          onClick={() => setSection("indian")}
        />
        <SectionButton
          active={section === "crypto"}
          kicker="Crypto"
          title="Live insights"
          detail="Live charts and a buy, hold, or sell read."
          onClick={() => setSection("crypto")}
        />
      </div>
      <div className="mt-10">{section === "indian" ? indian : crypto}</div>
    </div>
  )
}

function SectionButton({
  active,
  kicker,
  title,
  detail,
  onClick,
}: {
  active: boolean
  kicker: string
  title: string
  detail: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-2xl border px-5 py-5 text-left transition-colors",
        active ? "border-foreground bg-card" : "border-border bg-background hover:border-foreground/30",
      )}
    >
      <span className="text-xs uppercase tracking-[0.18em] text-seal">{kicker}</span>
      <span className="mt-2 block font-serif text-3xl tracking-tight">{title}</span>
      <span className="mt-2 block text-sm leading-6 text-muted-foreground">{detail}</span>
    </button>
  )
}
