import { Suspense } from "react"
import { SignIn } from "@clerk/nextjs"
import Link from "next/link"

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="text-center">
          <p className="font-serif text-3xl tracking-tight">Bazaar Board</p>
          <p className="mt-2 text-sm text-muted-foreground">Sign in with your email to open the desk.</p>
        </div>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading sign in…</p>}>
          <SignIn
            appearance={{ elements: { socialButtonsRoot: "hidden", dividerRow: "hidden" } }}
            fallbackRedirectUrl="/"
            path="/sign-in"
            routing="path"
            signUpUrl="/sign-up"
            withSignUp
          />
        </Suspense>
        <Link href="/admin" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Admin settings
        </Link>
      </div>
    </main>
  )
}
