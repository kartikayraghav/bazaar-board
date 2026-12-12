import { Suspense } from "react"
import { SignUp } from "@clerk/nextjs"

export default function SignUpPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="text-center">
          <p className="font-serif text-3xl tracking-tight">Bazaar Board</p>
          <p className="mt-2 text-sm text-muted-foreground">Create an account with your email.</p>
        </div>
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading sign up…</p>}>
          <SignUp
            appearance={{ elements: { socialButtonsRoot: "hidden", dividerRow: "hidden" } }}
            fallbackRedirectUrl="/"
            path="/sign-up"
            routing="path"
            signInUrl="/sign-in"
          />
        </Suspense>
      </div>
    </main>
  )
}
