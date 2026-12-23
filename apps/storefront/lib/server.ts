import "server-only"
import { cookies } from "next/headers"
import { cache } from "react"
import type { Item, Workshop, Zone } from "./types"

export const TOKEN_COOKIE = "mm_token"
export const backendUrl = () => process.env.MEDUSA_URL || "http://localhost:9000"

export function backendHeaders(): Record<string, string> {
  return { "x-publishable-api-key": process.env.MEDUSA_PUBLISHABLE_KEY ?? "", "Content-Type": "application/json" }
}

async function publicData<T>(path: string): Promise<T> {
  const res = await fetch(`${backendUrl()}/store/metal/${path}`, { headers: backendHeaders(), next: { revalidate: 60 } })
  if (!res.ok) throw new Error(`The marketplace API answered ${res.status} for ${path}`)
  return res.json()
}

export const getItems = cache(async () => (await publicData<{ items: Item[] }>("items")).items)
export const getWorkshops = cache(async () => (await publicData<{ workshops: Workshop[] }>("workshops")).workshops)
export const getZones = cache(async () => (await publicData<{ zones: Zone[] }>("zones")).zones)

/** Private data for the signed-in buyer. Null means signed out, or not theirs. */
export async function getMine<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value
  if (!token) return null
  const res = await fetch(`${backendUrl()}/store/metal/me/${path}`, {
    headers: { ...backendHeaders(), Authorization: `Bearer ${token}` }, cache: "no-store",
  })
  if (res.status === 401 || res.status === 404) return null
  if (!res.ok) throw new Error(`The marketplace API answered ${res.status}`)
  return res.json()
}

export const isSignedIn = async () => (await cookies()).has(TOKEN_COOKIE)
