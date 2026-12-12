import { auth } from "@clerk/nextjs/server"
import { connection } from "next/server"
import { loadCryptoBoard } from "@/lib/crypto"

export async function GET() {
  await connection()
  const { userId } = await auth()
  if (!userId) {
    return Response.json({ error: "Sign in to see crypto insights." }, { status: 401 })
  }
  return Response.json(await loadCryptoBoard())
}
