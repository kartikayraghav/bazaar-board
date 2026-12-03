import Link from "next/link"

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-20">
      <p className="text-xs uppercase tracking-[0.16em] text-seal">Missing page</p>
      <h1 className="mt-3 font-serif text-4xl tracking-tight">That company or sector is not on this desk.</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        The snapshot covers a fixed set of listed Indian names. Search from the sector list.
      </p>
      <Link href="/" className="mt-6 inline-block text-sm font-medium text-seal hover:underline">
        Back to sectors
      </Link>
    </main>
  )
}
