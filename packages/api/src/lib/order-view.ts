import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { agreementState } from "./agreement"
import { allowedMoves, type DeskStatus } from "./order-status"
import { paidTotal } from "./payments"
import { services } from "./services"
import { askable, siteJobs } from "./site-jobs-view"

type Desk = Awaited<ReturnType<ReturnType<typeof services>["desk"]["listDeskOrders"]>>[number]

async function sellerNames(container: MedusaContainer, ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; handle: string }>()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id", "name", "handle"], filters: { id: [...new Set(ids)] } })
  return new Map((data as { id: string; name: string; handle: string }[]).map((s) => [s.id, { name: s.name, handle: s.handle }]))
}

/** When the payments first added up to the deposit, or null while they don't. */
function depositPaidAt(records: { amount: number; received_at: Date; voided_at: Date | null }[], deposit: number, confirmedAt: Date | null) {
  if (deposit === 0) return confirmedAt
  let paid = 0
  for (const r of records.filter((r) => !r.voided_at)) {
    paid += r.amount
    if (paid >= deposit) return r.received_at
  }
  return null
}

/** Open orders where the buyer wrote last, with the time they wrote. */
export async function waitingForReply(container: MedusaContainer, orders: Pick<Desk, "order_id" | "status">[]) {
  const open = orders.filter((o) => o.status !== "completed" && o.status !== "cancelled").map((o) => o.order_id)
  const messages = open.length
    ? await services(container).desk.listOrderMessages(
        { order_id: open }, { select: ["id", "order_id", "sender", "created_at"], order: { created_at: "DESC" }, take: 10_000 }
      )
    : []
  const last = new Map<string, (typeof messages)[number]>()
  for (const m of messages) if (!last.has(m.order_id)) last.set(m.order_id, m)
  return new Map([...last].flatMap(([id, m]) => (m.sender === "buyer" ? [[id, m.created_at] as const] : [])))
}

/** Rows for lists: status, money and who, without the handover code. */
export async function orderRows(container: MedusaContainer, orders: Desk[]) {
  const { desk, payments } = services(container)
  const ids = orders.map((o) => o.order_id)
  const [names, paid, sheets, waiting] = await Promise.all([
    sellerNames(container, orders.map((o) => o.seller_id)),
    payments.listPaymentRecords({ order_id: ids }, { take: 10_000 }),
    desk.listJobSheets({ order_id: ids }, { select: ["id", "order_id", "version", "status"], take: 10_000 }),
    waitingForReply(container, orders),
  ])
  return orders.map((o) => {
    const { code: _code, code_attempts, ...rest } = o
    const paidSoFar = paidTotal(paid.filter((p) => p.order_id === o.order_id))
    return {
      ...rest,
      code_locked: code_attempts >= 5,
      workshop: names.get(o.seller_id) ?? null,
      paid: paidSoFar,
      due: o.total - paidSoFar,
      agreement: agreementState(o.agreement_required, sheets.filter((s) => s.order_id === o.order_id)),
      waiting_since: waiting.get(o.order_id) ?? null,
      next: allowedMoves(o.status as DeskStatus, o.method),
    }
  })
}

type Item = {
  id: string; title: string; subtitle: string | null; quantity: number; unit_price: number
  thumbnail: string | null; metadata: Record<string, unknown> | null
}

export async function orderDetail(container: MedusaContainer, order: Desk, viewer: "buyer" | "workshop" | "admin") {
  const { desk, payments, quotes, workshops } = services(container)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [[row], { data }, events, records, milestones, disputes, [profile], zones, sheets, messages, jobs] = await Promise.all([
    orderRows(container, [order]),
    query.graph({
      entity: "order",
      fields: ["id", "items.id", "items.title", "items.subtitle", "items.quantity", "items.unit_price", "items.thumbnail", "items.metadata"],
      filters: { id: order.order_id },
    }),
    desk.listDeskEvents({ order_id: order.order_id }, { order: { created_at: "ASC" }, take: 200 }),
    payments.listPaymentRecords({ order_id: order.order_id }, { order: { created_at: "ASC" }, take: 200 }),
    quotes.listMilestones({ order_id: order.order_id }, { order: { position: "ASC" } }),
    desk.listDisputes({ order_id: order.order_id }, { order: { created_at: "DESC" } }),
    workshops.listWorkshopProfiles({ seller_id: order.seller_id }),
    order.zone_id ? desk.listDeliveryZones({ id: order.zone_id }) : Promise.resolve([]),
    desk.listJobSheets({ order_id: order.order_id }, { order: { version: "DESC" }, take: 100 }),
    desk.listOrderMessages({ order_id: order.order_id }, { order: { created_at: "ASC" }, take: 1000 }),
    siteJobs(container, { order_id: order.order_id }),
  ])
  const reviews = viewer === "buyer" && order.status === "completed"
    ? (await query.graph({ entity: "order", fields: ["id", "reviews.rating"], filters: { id: order.order_id } })).data as unknown as
      { reviews?: { rating: number }[] }[]
    : []
  const waiting = order.status === "ready_for_pickup" || order.status === "out_for_delivery"
  const items = ((data[0] as unknown as { items?: Item[] })?.items ?? []).map((i) => ({
    ...i, quantity: Number(i.quantity), unit_price: Number(i.unit_price),
  }))
  return {
    ...row,
    // The workshop must hear the code from the buyer, so it never sees it here.
    code: viewer === "admin" || (viewer === "buyer" && waiting) ? order.code : null,
    items,
    my_rating: reviews[0]?.reviews?.[0]?.rating ?? null,
    zone_name: zones[0]?.name ?? null,
    events: events.map(({ from_status, to_status, actor, note, created_at }) => ({ from_status, to_status, actor, note: viewer === "buyer" && actor !== "buyer" && to_status === "confirmed" ? null : note, created_at })),
    payments: records.filter((r) => viewer === "admin" || !r.voided_at),
    // The deposit step follows the money, so nobody has to tick it and removing a wrong payment undoes it.
    // The last step is done when the order is marked ready or sent out.
    milestones: milestones.map((m, i) => {
      if (m.done_at) return m
      if (m.position === 0) return { ...m, done_at: depositPaidAt(records, m.amount, order.confirmed_at) }
      const ready = i === milestones.length - 1 && events.find((e) => ["ready_for_pickup", "out_for_delivery"].includes(e.to_status))
      return ready ? { ...m, done_at: ready.created_at } : m
    }),
    disputes,
    site_jobs: jobs,
    can_ask: viewer === "buyer" ? await askable(container, order, jobs) : [],
    job_sheets: sheets.map(({ sent_by: _s, answered_by_id: _a, ...s }) => s),
    messages: messages.map(({ id, sender, body, files, created_at }) => ({ id, sender, body, files, created_at })),
    workshop_contact: profile
      ? { phone: profile.phone, till_number: profile.till_number, address: profile.address, opening_hours: profile.opening_hours, lat: profile.lat, lng: profile.lng }
      : null,
  }
}
