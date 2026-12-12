"use client"

import { useState, useTransition } from "react"
import { setLoginRequired } from "@/app/admin/actions"

export function LoginSwitch({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useState(enabled)
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()

  function toggle() {
    const next = !on
    setOn(next)
    setError("")
    startTransition(async () => {
      const result = await setLoginRequired(next)
      setOn(result.loginRequired)
      if (!result.ok) setError(result.message)
    })
  }

  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <p className="font-medium">Require login</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {on
            ? "Visitors sign in with email before the desk opens."
            : "The desk is open. Visitors are not asked to sign in."}
        </p>
        {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Require login"
        disabled={pending}
        onClick={toggle}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? "bg-primary" : "bg-muted"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-background shadow transition-transform ${on ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    </div>
  )
}
