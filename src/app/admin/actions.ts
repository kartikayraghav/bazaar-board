"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { clearAdminCookie, credentialsMatch, isAdmin, setAdminCookie } from "@/lib/admin-session"
import { loginRequired, saveLoginRequired } from "@/lib/site-settings"

export async function adminSignIn(formData: FormData) {
  const email = String(formData.get("email") ?? "")
  const password = String(formData.get("password") ?? "")
  if (!credentialsMatch(email, password)) redirect("/admin?error=1")
  await setAdminCookie()
  redirect("/admin")
}

export async function adminSignOut() {
  await clearAdminCookie()
  redirect("/admin")
}

export async function setLoginRequired(required: boolean) {
  const current = await loginRequired()
  if (!(await isAdmin())) {
    return { ok: false as const, loginRequired: current, message: "Sign in to the admin panel again." }
  }
  try {
    await saveLoginRequired(required)
  } catch (error) {
    console.error("Could not save the login setting", error)
    return { ok: false as const, loginRequired: current, message: "The setting could not be saved." }
  }
  revalidatePath("/", "layout")
  revalidatePath("/admin")
  return { ok: true as const, loginRequired: required, message: "" }
}
