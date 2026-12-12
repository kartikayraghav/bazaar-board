import Link from "next/link"
import { snapshotWhen } from "@/lib/format"

export function SiteFooter({ asOf, sources }: { asOf: string; sources: string[] }) {
  return (
    <footer className="mt-16 min-w-0 border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <p>
          Fundamentals are a snapshot from {snapshotWhen(asOf)}. Prices on the full list and on each
          company refresh from the live quote while the page is open. This is not a recommendation to
          buy, sell, or hold any share.
        </p>
        <p>{sources.join(" · ")}</p>
        <p>
          <Link href="/admin" className="underline-offset-4 hover:underline">
            Admin
          </Link>
        </p>
      </div>
    </footer>
  )
}
