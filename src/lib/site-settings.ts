import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { get, put } from "@vercel/blob"

const BLOB_PATH = "site-settings.json"
const LOCAL_PATH = path.join(process.cwd(), "data", "site-settings.json")

export function parseSiteSettings(raw: string) {
  try {
    const value = JSON.parse(raw) as { loginRequired?: unknown }
    if (typeof value.loginRequired === "boolean") return { loginRequired: value.loginRequired }
  } catch {
    // A missing or broken file keeps the desk behind email sign-in.
  }
  return { loginRequired: true }
}

export async function loginRequired() {
  try {
    const settings = blobConfigured() ? await readBlob() : await readLocal()
    return settings.loginRequired
  } catch (error) {
    console.error("Could not read the login setting", error)
    return true
  }
}

export async function saveLoginRequired(required: boolean) {
  const body = JSON.stringify({ loginRequired: required })
  if (!blobConfigured()) {
    await mkdir(path.dirname(LOCAL_PATH), { recursive: true })
    await writeFile(LOCAL_PATH, body)
    return
  }
  await put(BLOB_PATH, body, {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  })
}

function blobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
}

async function readBlob() {
  const result = await get(BLOB_PATH, { access: "private", useCache: false })
  if (!result || result.statusCode !== 200) return { loginRequired: true }
  return parseSiteSettings(await new Response(result.stream).text())
}

async function readLocal() {
  try {
    return parseSiteSettings(await readFile(LOCAL_PATH, "utf8"))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { loginRequired: true }
    throw error
  }
}
