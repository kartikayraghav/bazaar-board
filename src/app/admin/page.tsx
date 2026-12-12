import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { adminSignIn, adminSignOut } from "@/app/admin/actions"
import { LoginSwitch } from "@/components/login-switch"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { adminConfigured, isAdmin } from "@/lib/admin-session"
import { loginRequired } from "@/lib/site-settings"

export const metadata: Metadata = {
  title: "Admin",
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  return (
    <Suspense fallback={<main className="px-4 py-16 text-sm text-muted-foreground">Opening the admin panel…</main>}>
      <AdminScreen searchParams={searchParams} />
    </Suspense>
  )
}

async function AdminScreen({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  if (await isAdmin()) {
    const required = await loginRequired()
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="flex w-full max-w-lg flex-col gap-8">
          <div>
            <p className="font-serif text-3xl tracking-tight">Settings</p>
            <p className="mt-2 text-sm text-muted-foreground">
              This panel stays behind the admin sign-in. The switch below is the only thing that changes visitor access.
            </p>
          </div>
          <section className="rounded-xl border border-border p-5">
            <LoginSwitch enabled={required} />
          </section>
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
              Open the desk
            </Link>
            <form action={adminSignOut}>
              <Button type="submit" variant="outline">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </main>
    )
  }

  const params = await searchParams
  const rejected = params.error === "1"
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="text-center">
          <p className="font-serif text-3xl tracking-tight">Bazaar Board</p>
          <p className="mt-2 text-sm text-muted-foreground">Admin sign-in for the settings panel.</p>
        </div>
        {adminConfigured() ? (
          <form action={adminSignIn} className="flex w-full flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm">
              Email
              <Input name="email" type="email" autoComplete="username" required />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              Password
              <Input name="password" type="password" autoComplete="current-password" required />
            </label>
            {rejected ? <p className="text-sm text-destructive">That email or password is not the admin account.</p> : null}
            <Button type="submit" className="mt-1 h-9">
              Sign in
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">Admin sign-in is not configured on this server yet.</p>
        )}
      </div>
    </main>
  )
}
