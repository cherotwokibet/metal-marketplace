"use client"
import { useSyncExternalStore } from "react"
import { MAX_QUANTITY } from "./format"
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

/** A list kept in this browser and shared by every part of the page, and by other open tabs. */
function keptList<T>(key: string) {
  const empty: T[] = []
  let snapshot: T[] | null = null
  const listeners = new Set<() => void>()
  const read = (): T[] => {
    if (snapshot) return snapshot
    try {
      snapshot = JSON.parse(localStorage.getItem(key) ?? "[]") as T[]
    } catch {
      snapshot = empty
    }
    return snapshot
  }
  const write = (list: T[]) => {
    snapshot = list
    try { localStorage.setItem(key, JSON.stringify(list)) } catch { /* private mode: the list lasts until the tab closes */ }
    listeners.forEach((l) => l())
  }
  const subscribe = (listener: () => void) => {
    const onStorage = (e: StorageEvent) => { if (e.key === key) { snapshot = null; listener() } }
    listeners.add(listener)
    window.addEventListener("storage", onStorage)
    return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage) }
  }
  return { read, write, use: () => useSyncExternalStore(subscribe, read, () => empty) }
}

const basket = keptList<BasketLine>("mm_basket")
export const useBasket = basket.use
export const setBasket = basket.write
export const lineKey = (l: BasketLine) => l.id ?? `${l.offer_id}-${l.width_mm}-${l.height_mm}`
export const hasDesign = (l: BasketLine) => !!l.design_note?.trim() || !!l.held_files?.length
export const changeLine = (key: string, change: Partial<BasketLine>) => setBasket(basket.read().map((l) => (lineKey(l) === key ? { ...l, ...change } : l)))
/** Only what sets the price, so typing instructions doesn't ask for it again. */
export const pricedLine = ({ offer_id, quantity, width_mm, height_mm }: BasketLine) => ({ offer_id, quantity, width_mm, height_mm })

/** The same item in the same size adds up, unless one of them has its own design. */
export function addToBasket(line: BasketLine) {
  const same = (l: BasketLine) => !hasDesign(l) && !hasDesign(line) && l.offer_id === line.offer_id && l.width_mm === line.width_mm && l.height_mm === line.height_mm
  const lines = basket.read()
  setBasket(lines.some(same) ? lines.map((l) => (same(l) ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + line.quantity) } : l)) : [...lines, { ...line, id: crypto.randomUUID() }])
}

const saved = keptList<string>("mm_saved")
/** The offers this visitor marked to look at again. Newest first. */
export const useSaved = saved.use
export function toggleSaved(offer_id: string) {
  const list = saved.read()
  saved.write(list.includes(offer_id) ? list.filter((x) => x !== offer_id) : [offer_id, ...list].slice(0, 100))
}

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

export async function uploadPhoto(file: File): Promise<string> {
  const { files: [stored] } = await api<{ files: { url: string }[] }>("me/uploads", { files: [await shrinkPhoto(file)] })
  return stored.url
}

/** The online demo runs on a host that refuses bigger requests. The server's own limit is in the API's files.ts. */
export const MAX_VIDEO_MB = process.env.NEXT_PUBLIC_DEMO === "true" ? 4 : 40

export const TOO_BIG = `This video is over ${MAX_VIDEO_MB} MB. Send a shorter one.`
export const videoTooBig = (file: File) => file.type.startsWith("video/") && file.size > MAX_VIDEO_MB * 1024 * 1024

/** `fetch` can't say how much has gone up, and a video takes long enough that people need to see it move. */
export function uploadVideo(file: File, onProgress: (share: number) => void): Promise<string> {
  const tooBig = new ApiError(TOO_BIG, 413)
  if (videoTooBig(file)) return Promise.reject(tooBig)
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest()
    req.open("POST", "/api/me/uploads/video")
    req.setRequestHeader("Content-Type", "application/octet-stream")
    req.responseType = "json"
    req.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total) }
    req.onerror = () => reject(new ApiError("The connection dropped. Try again.", 0))
    req.onload = () => {
      if (req.status < 300 && req.response?.file) resolve(req.response.file.url)
      else reject(req.status === 413 ? tooBig : new ApiError(req.response?.message ?? "Something went wrong. Try again.", req.status))
    }
    req.send(file)
  })
}
