import { createHmac, createHash, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { connection } from "next/server"

export const ADMIN_COOKIE = "bb_admin"
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14

export function adminConfigured() {
  return Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && process.env.ADMIN_SESSION_SECRET)
}

export function credentialsMatch(email: string, password: string) {
  const expectedEmail = process.env.ADMIN_EMAIL ?? ""
  const expectedPassword = process.env.ADMIN_PASSWORD ?? ""
  if (!expectedEmail || !expectedPassword) return false
  return (
    sameSecret(email.trim().toLowerCase(), expectedEmail.trim().toLowerCase()) &&
    sameSecret(password, expectedPassword)
  )
}

export function signAdminToken(secret: string, now: number) {
  const payload = Buffer.from(JSON.stringify({ exp: now + MAX_AGE_SECONDS * 1000 })).toString("base64url")
  const signature = createHmac("sha256", secret).update(payload).digest("base64url")
  return `${payload}.${signature}`
}

export function adminTokenValid(token: string | undefined, secret: string, now: number) {
  if (!token || !secret) return false
  const [payload, signature] = token.split(".")
  if (!payload || !signature) return false
  const expected = createHmac("sha256", secret).update(payload).digest("base64url")
  if (!sameSecret(signature, expected)) return false
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown }
    return typeof parsed.exp === "number" && parsed.exp > now
  } catch {
    return false
  }
}

export async function isAdmin() {
  await connection()
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) return false
  const token = (await cookies()).get(ADMIN_COOKIE)?.value
  if (!token) return false
  return adminTokenValid(token, secret, Date.now())
}

export async function setAdminCookie() {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) throw new Error("Admin session is not configured")
  const jar = await cookies()
  jar.set(ADMIN_COOKIE, signAdminToken(secret, Date.now()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  })
}

export async function clearAdminCookie() {
  const jar = await cookies()
  jar.delete(ADMIN_COOKIE)
}

function sameSecret(left: string, right: string) {
  const a = createHash("sha256").update(left).digest()
  const b = createHash("sha256").update(right).digest()
  return timingSafeEqual(a, b)
}
