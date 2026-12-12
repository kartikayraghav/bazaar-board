import { auth } from "@clerk/nextjs/server"
import { connection } from "next/server"
import { CryptoBoardView, CryptoLocked } from "@/components/crypto-section"
import { loadCryptoBoard } from "@/lib/crypto"

export async function CryptoGate() {
  await connection()
  const { userId } = await auth()
  if (!userId) return <CryptoLocked />
  const board = await loadCryptoBoard()
  return <CryptoBoardView initial={board} />
}
