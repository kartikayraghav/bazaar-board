import Link from "next/link"
import { AccountButton } from "@/components/account-button"

const LINKS = [
  { href: "/shares", label: "All shares" },
  { href: "/", label: "Sectors" },
  { href: "/compare", label: "Compare" },
  { href: "/method", label: "Method" },
]

export function SiteHeader({ showAccount = true }: { showAccount?: boolean }) {
  return (
    <header className="min-w-0 border-b border-border/80">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="group flex items-baseline gap-3">
          <span className="whitespace-nowrap font-serif text-2xl tracking-tight text-foreground">Bazaar Board</span>
          <span className="hidden text-xs uppercase tracking-[0.16em] text-muted-foreground sm:inline">
            Markets
          </span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground sm:px-3"
            >
              {link.label}
            </Link>
          ))}
          {showAccount ? <AccountButton /> : null}
        </nav>
      </div>
    </header>
  )
}
