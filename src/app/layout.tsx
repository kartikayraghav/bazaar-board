import type { Metadata } from "next"
import { Fraunces, Outfit } from "next/font/google"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { TooltipProvider } from "@/components/ui/tooltip"
import { getMarket } from "@/lib/market"
import "./globals.css"

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
})

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
})

export const metadata: Metadata = {
  title: {
    default: "Bazaar Board",
    template: "%s · Bazaar Board",
  },
  description:
    "Every NSE equity on one screen, grouped by industry — healthcare, renewable energy, and the rest — with a standout score and a live price.",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const market = getMarket()
  return (
    <html lang="en" className={`${outfit.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full bg-background text-foreground">
        <TooltipProvider>
          <div className="flex min-h-full min-w-0 flex-col">
            <SiteHeader />
            <div className="min-w-0 flex-1">{children}</div>
            <SiteFooter asOf={market.asOf} sources={market.sources} />
          </div>
        </TooltipProvider>
      </body>
    </html>
  )
}
