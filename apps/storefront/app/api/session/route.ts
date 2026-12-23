import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { TOKEN_COOKIE } from "@/lib/server"

export async function DELETE() {
  ;(await cookies()).delete(TOKEN_COOKIE)
  return NextResponse.json({ ok: true })
}
