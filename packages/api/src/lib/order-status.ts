import { workMayStart, type Agreement } from "./agreement"

export const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "preparing",
  "ready_for_pickup",
  "out_for_delivery",
  "completed",
  "cancelled",
  "delivery_failed",
] as const
export type DeskStatus = (typeof ORDER_STATUSES)[number]
export type DeliveryMethod = "pickup" | "delivery" | "courier"
export type Actor = "buyer" | "workshop" | "admin"

const MOVES: Record<DeskStatus, DeskStatus[]> = {
  placed: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready_for_pickup", "out_for_delivery", "cancelled"],
  ready_for_pickup: ["completed", "cancelled"],
  out_for_delivery: ["completed", "delivery_failed"],
  delivery_failed: ["out_for_delivery", "cancelled"],
  completed: [],
  cancelled: [],
}

export class StatusError extends Error {}

export type MoveContext = {
  from: DeskStatus
  to: DeskStatus
  actor: Actor
  method: DeliveryMethod
  total: number
  paid: number
  deposit_required: number
  delivery_fee_pending: boolean
  agreement: Agreement
}

export function allowedMoves(from: DeskStatus, method: DeliveryMethod): DeskStatus[] {
  return MOVES[from].filter((to) => {
    if (to === "ready_for_pickup") return method === "pickup"
    if (to === "out_for_delivery") return method !== "pickup"
    return true
  })
}

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`

/** Throws when the move breaks a pilot rule. The handover code is checked separately. */
export function assertMove(c: MoveContext): void {
  if (!allowedMoves(c.from, c.method).includes(c.to)) {
    throw new StatusError(
      `An order that is ${c.from.replace(/_/g, " ")} can't become ${c.to.replace(/_/g, " ")}`
    )
  }

  if (c.actor === "buyer" && !(c.from === "placed" && c.to === "cancelled")) {
    throw new StatusError("This order is already confirmed. Call the shop to change it.")
  }
  if (c.to === "cancelled" && c.actor === "workshop") {
    throw new StatusError("Ask marketplace staff to cancel this order, so the buyer gets a call")
  }
  if (c.to === "confirmed" && c.actor !== "admin") {
    throw new StatusError("Only marketplace staff can confirm an order")
  }
  if (c.to === "confirmed" && c.delivery_fee_pending) {
    throw new StatusError("Set the delivery fee before confirming this order")
  }
  if (c.to === "preparing" && !workMayStart(c.agreement)) {
    throw new StatusError(
      c.agreement === "to_write" ? "Send the buyer a job sheet first, and start once they agree to it" : "The buyer hasn't agreed to the job sheet yet"
    )
  }
  if (c.to === "preparing" && c.paid < c.deposit_required) {
    throw new StatusError(
      `Record the deposit first: ${kes(c.paid)} of ${kes(c.deposit_required)} received`
    )
  }
  // Nobody collects cash from a courier parcel, so it is paid before it leaves.
  if (c.to === "out_for_delivery" && c.method === "courier" && c.paid < c.total) {
    throw new StatusError(`Courier orders are paid in full before dispatch: ${kes(c.total - c.paid)} is still due`)
  }
  if (c.to === "completed" && c.paid < c.total) {
    throw new StatusError(`Record the payment first: ${kes(c.total - c.paid)} is still due`)
  }
}
