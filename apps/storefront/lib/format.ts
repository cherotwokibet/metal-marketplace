import type { Pricing, Status } from "./types"

export const kes = (n: number) => `KES\u00a0${n.toLocaleString("en-KE")}`

/** The most of one item in one order. The API has the same limit. */
export const MAX_QUANTITY = 5000

export const isVideo = (url: string) => /\.(mp4|mov|webm)$/i.test(url)

export const day = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso))

export const dayTime = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso))

export const rateLabel = (p: Pricing) =>
  p.mode === "fixed" ? kes(p.rate) : `${kes(p.rate)} per ${p.mode === "per_sqft" ? "sq ft" : "metre"}`

/** The least anyone can pay for this item, so items priced by size can stand beside fixed prices. */
export const fromPrice = (p: Pricing) => (p.mode === "fixed" ? p.rate : p.min_charge || p.rate)

/** Several workshops can sell the same product, so the link says whose it is. */
export const itemHref = (handle: string, workshop: string) => `/items/${handle}?from=${workshop}`

export const days = (n: number) => (n === 0 ? "Ready now" : n === 1 ? "Ready in 1 day" : `Ready in ${n} days`)

export const statusText: Record<Status, string> = {
  placed: "Waiting for our call",
  confirmed: "Confirmed",
  preparing: "Being made",
  ready_for_pickup: "Ready for pickup",
  out_for_delivery: "On the way",
  completed: "Completed",
  cancelled: "Cancelled",
  delivery_failed: "Delivery missed",
}

export const paymentMethod: Record<string, string> = { cash: "Cash", mpesa_till: "M-Pesa till", counter: "At the counter" }

/** A quick price while the buyer types. The server works out the real one before anything is ordered. */
export function estimate(p: Pricing, width: number | null, height: number | null, size = (mm: number) => `${mm} mm`): { price: number } | { problem: string } {
  if (p.mode === "fixed") return { price: p.rate }
  const check = (name: string, v: number | null, min: number | null, max: number | null) => {
    if (!v) return `Enter the ${name}`
    if (min && v < min) return `The smallest ${name} is ${size(min)}`
    if (max && v > max) return `The largest ${name} is ${size(max)}`
    return null
  }
  const wide = check(p.mode === "per_metre" ? "length" : "width", width, p.min_width_mm, p.max_width_mm)
  if (wide) return { problem: wide }
  if (p.mode === "per_metre") return { price: Math.max(Math.round((p.rate * width!) / 1000), p.min_charge) }
  const high = check("height", height, p.min_height_mm, p.max_height_mm)
  if (high) return { problem: high }
  return { price: Math.max(Math.round((p.rate * width! * height!) / (304.8 * 304.8)), p.min_charge) }
}
