"use client"
import { useSyncExternalStore } from "react"
import type { BasketLine } from "./types"

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

export async function api<T>(path: string, body?: object): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/${path}`, body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : { cache: "no-store" })
  } catch {
    throw new ApiError("You seem to be offline. Check your connection and try again.", 0)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.message ?? "Something went wrong. Try again.", res.status)
  return data as T
}

const KEY = "mm_basket"
const EMPTY: BasketLine[] = []
let snapshot: BasketLine[] | null = null
const listeners = new Set<() => void>()

function read(): BasketLine[] {
  if (snapshot) return snapshot
  try {
    snapshot = JSON.parse(localStorage.getItem(KEY) ?? "[]") as BasketLine[]
  } catch {
    snapshot = EMPTY
  }
  return snapshot
}

export function setBasket(lines: BasketLine[]) {
  snapshot = lines
  try { localStorage.setItem(KEY, JSON.stringify(lines)) } catch { /* private mode: the basket lasts until the tab closes */ }
  listeners.forEach((l) => l())
}

export function addToBasket(line: BasketLine) {
  const same = (l: BasketLine) => l.offer_id === line.offer_id && l.width_mm === line.width_mm && l.height_mm === line.height_mm
  const lines = read()
  setBasket(lines.some(same) ? lines.map((l) => (same(l) ? { ...l, quantity: l.quantity + line.quantity } : l)) : [...lines, line])
}

export const useBasket = () =>
  useSyncExternalStore(
    (listener) => {
      const onStorage = (e: StorageEvent) => { if (e.key === KEY) { snapshot = null; listener() } }
      listeners.add(listener)
      window.addEventListener("storage", onStorage)
      return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage) }
    },
    read,
    () => EMPTY
  )

/** Phone photos are several megabytes, so they are shrunk before they use up mobile data. */
export async function shrinkPhoto(file: File): Promise<{ name: string; data: string }> {
  const bitmap = await createImageBitmap(file).catch(() => { throw new ApiError("That file isn't a photo we can read", 400) })
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return { name: file.name.slice(0, 100), data: canvas.toDataURL("image/jpeg", 0.82) }
}

export async function uploadPhotos(files: File[]): Promise<string[]> {
  const shrunk = await Promise.all(files.map(shrinkPhoto))
  const { files: stored } = await api<{ files: { url: string }[] }>("me/uploads", { files: shrunk })
  return stored.map((f) => f.url)
}
