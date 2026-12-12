"use client"

import dynamic from "next/dynamic"

const ClerkUserButton = dynamic(() => import("@clerk/nextjs").then((mod) => mod.UserButton), {
  ssr: false,
  loading: () => <span className="inline-block size-7 rounded-full bg-muted" aria-hidden />,
})

export function AccountButton() {
  return <ClerkUserButton />
}
