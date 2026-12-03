import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { BandId } from "@/lib/types"

const TONE: Record<BandId, string> = {
  "stands-out": "border-transparent bg-good-bg text-good",
  "holds-up": "border-transparent bg-hold-bg text-hold",
  mixed: "border-transparent bg-mid-bg text-mid",
  lags: "border-transparent bg-weak-bg text-weak",
  unscored: "border-transparent bg-muted text-muted-foreground",
}

export function BandPill({ id, label }: { id: BandId; label: string }) {
  return (
    <Badge variant="outline" className={cn("h-6 px-2 text-[11px] tracking-wide uppercase", TONE[id])}>
      {label}
    </Badge>
  )
}
