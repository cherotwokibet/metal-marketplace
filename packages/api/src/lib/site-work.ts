import type { SizeClass } from "./delivery"
import type { DeliveryMethod, DeskStatus } from "./order-status"

/** Work at the buyer's place: with a new order, or later on something that was bought here. */
export const SITE_KINDS = ["measuring", "removal", "installation", "repair", "repaint", "servicing"] as const
export type SiteKind = (typeof SITE_KINDS)[number]
/** Chosen with the order. Repairs and upkeep come after it. */
export const WITH_ORDER = ["measuring", "removal", "installation"] as const satisfies readonly SiteKind[]
export const AFTER_ORDER = ["repair", "installation", "removal", "repaint", "servicing"] as const satisfies readonly SiteKind[]
/** What a workshop sets a price for in advance. The rest is priced after the workshop knows what is wrong. */
export type OrderKind = (typeof WITH_ORDER)[number]

export const SITE_NAMES: Record<SiteKind, string> = {
  measuring: "Measuring at your place", removal: "Taking out the old one", installation: "Installation",
  repair: "Repair", repaint: "Repainting", servicing: "Checking and oiling",
}

/** `asked`: the workshop has to name a price. `offered`: the buyer has to say yes to it. */
export const JOB_STATUSES = ["asked", "offered", "agreed", "done", "cancelled"] as const
export type JobStatus = (typeof JOB_STATUSES)[number]
export const OPEN_JOB: JobStatus[] = ["asked", "offered", "agreed"]

export type ServiceRates = {
  kind: string; is_active: boolean; note: string | null
  rate_s: number | null; rate_m: number | null; rate_l: number | null; rate_xl: number | null
}

/** Null means the workshop names its price after it has seen the job. Measuring is one visit, so size doesn't matter. */
export function rateFor(service: ServiceRates, size: SizeClass): number | null {
  const key = service.kind === "measuring" ? "rate_s" : (`rate_${size.toLowerCase()}` as "rate_s")
  return service[key] ?? null
}

export type PricedLine = { title: string; quantity: number; size_class: SizeClass; services: OrderKind[] }
export type JobDraft = { kind: SiteKind; covers: string; price: number | null }

/** One job for each kind of work, however many items it covers, because the workshop comes once. */
export function jobsFor(lines: PricedLine[], services: ServiceRates[]): JobDraft[] {
  return WITH_ORDER.flatMap((kind) => {
    const chosen = lines.filter((l) => l.services.includes(kind))
    if (!chosen.length) return []
    const service = services.find((s) => s.kind === kind && s.is_active)
    if (!service) throw new Error(`This workshop doesn't offer "${SITE_NAMES[kind].toLowerCase()}". Take it off and try again.`)
    const rates = chosen.map((l) => rateFor(service, l.size_class))
    const price = rates.some((r) => r === null) ? null
      : kind === "measuring" ? rates[0] : rates.reduce<number>((sum, r, i) => sum + r! * chosen[i].quantity, 0)
    return [{ kind, covers: chosen.map((l) => `${l.quantity} × ${l.title}`).join(", "), price }]
  })
}

/** Work that a custom quote already includes. It is booked and tracked, but paid with the order. */
export function jobsInQuote(lines: { kind: string; label: string }[]): JobDraft[] {
  return (["removal", "installation"] as const).flatMap((kind) => {
    const mine = lines.filter((l) => l.kind === kind)
    return mine.length ? [{ kind, covers: mine.map((l) => l.label).join(", "), price: 0 }] : []
  })
}

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`

/** What the workshop's price and date turn a job into. A price the buyer hasn't seen always goes back to them. */
export function offerStatus(job: { status: JobStatus; price: number | null }, price: number): JobStatus {
  if (job.status === "done" || job.status === "cancelled") throw new Error("This job is already closed")
  return price === 0 || (job.status === "agreed" && price === job.price) ? "agreed" : "offered"
}

/** Repairs of the workshop's own work are free during the warranty, so charging for one needs a reason. */
export function assertRepairPrice(kind: SiteKind, price: number, note: string | null, warrantyUntil: Date | string | null, now = new Date()) {
  if (kind === "repair" && price > 0 && warrantyUntil && new Date(warrantyUntil) >= now && !note) {
    throw new Error("This item is still under warranty. Say why this repair isn't covered.")
  }
}

/** Throws when the work can't be finished yet. */
export function assertFinish(job: { kind: SiteKind; status: JobStatus; price: number | null }, order: DeskStatus, paid: number | null) {
  if (job.status !== "agreed") throw new Error(job.status === "done" ? "This job is already done" : "The buyer hasn't agreed to a price for this yet")
  if (job.kind === "measuring" ? !["confirmed", "preparing"].includes(order) : job.kind === "installation" && order !== "completed") {
    throw new Error(job.kind === "measuring" ? "Measuring is for before the item is made" : "Hand the order over with the buyer's code first, then finish the installation")
  }
  if ((job.price ?? 0) > 0 && paid !== job.price) throw new Error(`Record the ${kes(job.price!)} the buyer paid for this`)
}

/** Fitting can come days after the handover, so the cover starts again when the item is up. It never gets shorter. */
export function warrantyAfter(kind: SiteKind, until: Date | string | null, days: number, now = new Date()): Date | null {
  const current = until ? new Date(until) : null
  if (kind !== "installation") return current
  const fresh = new Date(now.getTime() + days * 86_400_000)
  return current && current > fresh ? current : fresh
}

export type OfferedService = { kind: OrderKind; price: number | null; note: string | null }

/** What a workshop can do for one item of this size, in the order it happens. */
export const offeredFor = (services: ServiceRates[], size: SizeClass): OfferedService[] =>
  WITH_ORDER.flatMap((kind) => {
    const s = services.find((x) => x.kind === kind && x.is_active)
    return s ? [{ kind, price: rateFor(s, size), note: s.note }] : []
  })

/** What a buyer can still ask for on an order. A repair is always possible once they have the item. Workshops don't travel to other towns for the rest. */
export function askableKinds(status: DeskStatus, services: ServiceRates[], open: string[], method: DeliveryMethod = "pickup"): SiteKind[] {
  if (status === "placed" || status === "cancelled") return []
  if (method === "courier") return status === "completed" && !open.includes("repair") ? ["repair"] : []
  const kinds: readonly SiteKind[] = status === "completed" ? AFTER_ORDER : ["removal", "installation"]
  return kinds.filter((k) => !open.includes(k) && (k === "repair" || services.some((s) => s.kind === k && s.is_active)))
}
