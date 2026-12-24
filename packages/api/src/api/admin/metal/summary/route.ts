import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { effectiveRole } from "../../../../lib/access"
import { lastDays } from "../../../../lib/last-days"
import { ORDER_STATUSES } from "../../../../lib/order-status"
import { waitingForReply } from "../../../../lib/order-view"
import { siteJobList } from "../../../../lib/site-jobs-view"
import { services } from "../../../../lib/services"

/** What needs doing now, and the plan's pilot KPIs over the last 30 days. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { access, desk, payments, quotes, workshops } = services(req.scope)
  const since = { created_at: { $gte: new Date(Date.now() - 30 * 86_400_000) } }
  const [orders, open, requests, sent, disputes, profiles, waiting, asked, rows, [me]] = await Promise.all([
    desk.listDeskOrders(since, { take: 10_000 }),
    Promise.all(ORDER_STATUSES.map(async (status) => [status, (await desk.listAndCountDeskOrders({ status }, { take: 1 }))[1]] as const)),
    quotes.listQuoteRequests(since, { take: 10_000 }),
    quotes.listQuotes(since, { take: 10_000, order: { created_at: "ASC" } }),
    desk.listAndCountDisputes({ status: "open" }, { take: 1 }),
    workshops.listWorkshopProfiles({}, { take: 1000 }),
    desk.listDeskOrders({ status: "placed" }, { order: { created_at: "ASC" }, take: 5 }),
    quotes.listQuoteRequests({ status: "open" }, { order: { created_at: "ASC" }, take: 1000 }),
    access.listStaffMembers({}, { take: 1000 }),
    req.scope.resolve(Modules.USER).listUsers({ id: req.auth_context.actor_id }),
  ])
  const done = orders.filter((o) => o.status === "completed")
  // Money is counted for the same orders on both sides, so the share received can't pass what they are worth.
  const wanted = orders.filter((o) => o.status !== "cancelled" && o.status !== "placed")
  const received = wanted.length ? await payments.listPaymentRecords({ order_id: wanted.map((o) => o.order_id), voided_at: null }, { take: 10_000 }) : []
  const sales = new Map<string, { total: number; orders: number }>()
  for (const o of done) {
    const s = sales.get(o.seller_id) ?? { total: 0, orders: 0 }
    sales.set(o.seller_id, { total: s.total + o.total, orders: s.orders + 1 })
  }
  const best = [...sales].sort((a, b) => b[1].total - a[1].total).slice(0, 5)
  const { data: sellers } = best.length
    ? await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "seller", fields: ["id", "name"], filters: { id: best.map(([id]) => id) } })
    : { data: [] }
  const waits = requests
    .map((r) => sent.find((q) => q.request_id === r.id && q.created_at >= r.created_at))
    .flatMap((q) => (q ? [(+new Date(q.created_at) - +new Date(requests.find((r) => r.id === q.request_id)!.created_at)) / 3_600_000] : []))
    .sort((a, b) => a - b)
  const unfinished = await desk.listDeskOrders({ status: ORDER_STATUSES.filter((s) => s !== "completed" && s !== "cancelled") }, { take: 10_000 })
  const waitingReply = await waitingForReply(req.scope, unfinished)
  const answered = new Set((asked.length ? await quotes.listQuotes({ request_id: asked.map((r) => r.id) }, { take: 10_000 }) : []).map((q) => q.request_id))
  const unanswered = asked.filter((r) => !answered.has(r.id))
  res.json({
    me: { name: me?.first_name ?? null, role: effectiveRole(req.auth_context.actor_id, rows) },
    to_confirm: waiting.map((o) => ({ order_id: o.order_id, display_no: o.display_no, buyer_name: o.buyer_name, total: o.total, created_at: o.created_at })),
    waiting_for_quote: {
      count: unanswered.length,
      oldest: unanswered.slice(0, 5).map((r) => ({ id: r.id, display_id: r.display_id, item_type: r.item_type, buyer_name: r.buyer_name, created_at: r.created_at })),
    },
    to_reply: unfinished
      .flatMap((o) => (waitingReply.has(o.order_id) ? [{ order_id: o.order_id, display_no: o.display_no, buyer_name: o.buyer_name, waiting_since: waitingReply.get(o.order_id)! }] : []))
      .sort((a, b) => +new Date(a.waiting_since) - +new Date(b.waiting_since)).slice(0, 8),
    site_waiting: (await siteJobList(req.scope)).filter((j) => j.status === "asked" || j.status === "offered").slice(0, 5),
    workshops_to_check: profiles.filter((p) => !p.verified_at).length,
    counts: Object.fromEntries(open),
    open_disputes: disputes[1],
    verified_workshops: profiles.filter((p) => p.verified_at).length,
    money: { expected: wanted.reduce((n, o) => n + o.total, 0), received: received.reduce((n, p) => n + p.amount, 0) },
    orders_by_day: lastDays(orders, (o) => o.created_at, () => 1),
    top_workshops: best.map(([id, s]) => ({ id, name: sellers.find((x) => x.id === id)?.name ?? "Workshop", ...s })),
    last_30_days: {
      orders: orders.length, completed: done.length, sales: done.reduce((n, o) => n + o.total, 0),
      quote_requests: requests.length,
      accepted_share: requests.length ? requests.filter((r) => r.status === "accepted").length / requests.length : null,
      median_hours_to_first_quote: waits.length ? Math.round(waits[Math.floor(waits.length / 2)] * 10) / 10 : null,
    },
  })
}
