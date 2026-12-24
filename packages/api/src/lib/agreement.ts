/** The rules for job sheets: what the workshop and the buyer agree on before work starts. */
export const SHEET_STATUSES = ["sent", "changes", "agreed", "replaced"] as const
export type SheetStatus = (typeof SHEET_STATUSES)[number]

/**
 * Where the newest job sheet stands. `none` means the order doesn't need one, and `to_write` that it does and the
 * workshop hasn't sent it.
 */
export type Agreement = "none" | "to_write" | "waiting" | "changes" | "agreed"

export function agreementState(required: boolean, sheets: { version: number; status: SheetStatus }[]): Agreement {
  const latest = sheets.filter((s) => s.status !== "replaced").sort((a, b) => b.version - a.version)[0]
  if (!latest) return required ? "to_write" : "none"
  return latest.status === "sent" ? "waiting" : (latest.status as "changes" | "agreed")
}

export const workMayStart = (a: Agreement) => a === "none" || a === "agreed"

/** Sheets are for before the work and for changes during it, never for something that is already made. */
export const SHEET_STAGES: readonly string[] = ["confirmed", "preparing"]

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`

/** The order's money once a sheet is agreed. Throws when the sheet asks for something that can't be. */
export function sheetTotals(
  order: { items_total: number; total: number }, sheet: { price_change: number; deposit_required: number }, paid: number
) {
  const items_total = order.items_total + sheet.price_change
  const total = order.total + sheet.price_change
  if (items_total <= 0) throw new Error(`The price can come down by less than ${kes(order.items_total)}`)
  if (total < paid) throw new Error(`The buyer has already paid ${kes(paid)}, so the total can't be ${kes(total)}`)
  if (sheet.deposit_required > total) throw new Error("The deposit can't be more than the order total")
  return { items_total, total, deposit_required: sheet.deposit_required }
}

const HOUR = 3_600_000
/** Alerts cost money, so several messages in a row send one. */
export const worthAnAlert = (previous: { sender: string; created_at: Date | string } | undefined, sender: string, now = new Date()) =>
  !previous || previous.sender !== sender || +now - +new Date(previous.created_at) > HOUR
