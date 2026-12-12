import { Suspense } from "react"
import { auth } from "@clerk/nextjs/server"
import { connection } from "next/server"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { TooltipProvider } from "@/components/ui/tooltip"
import { getMarket } from "@/lib/market"
import { loginRequired } from "@/lib/site-settings"

async function DeskFrame({ children }: { children: React.ReactNode }) {
  await connection()
  const required = await loginRequired()
  if (required) await auth.protect()
  const market = getMarket()
  return (
    <TooltipProvider>
      <div className="flex min-h-full min-w-0 flex-1 flex-col">
        <SiteHeader showAccount />
        <div className="min-w-0 flex-1">{children}</div>
        <SiteFooter asOf={market.asOf} sources={market.sources} />
      </div>
    </TooltipProvider>
  )
}

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<main className="px-4 py-16 text-sm text-muted-foreground">Opening the desk…</main>}>
      <DeskFrame>{children}</DeskFrame>
    </Suspense>
  )
}
