import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { effectiveRole } from "../../../../lib/access"
import { ORDER_STATUSES } from "../../../../lib/order-status"
import { services } from "../../../../lib/services"

/** What needs doing now, and the plan's pilot KPIs over the last 30 days. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { access, desk, quotes, workshops } = services(req.scope)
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
  const waits = requests
    .map((r) => sent.find((q) => q.request_id === r.id && q.created_at >= r.created_at))
    .flatMap((q) => (q ? [(+new Date(q.created_at) - +new Date(requests.find((r) => r.id === q.request_id)!.created_at)) / 3_600_000] : []))
    .sort((a, b) => a - b)
  const answered = new Set((asked.length ? await quotes.listQuotes({ request_id: asked.map((r) => r.id) }, { take: 10_000 }) : []).map((q) => q.request_id))
  const unanswered = asked.filter((r) => !answered.has(r.id))
  res.json({
    me: { name: me?.first_name ?? null, role: effectiveRole(req.auth_context.actor_id, rows) },
    to_confirm: waiting.map((o) => ({ order_id: o.order_id, display_no: o.display_no, buyer_name: o.buyer_name, total: o.total, created_at: o.created_at })),
    waiting_for_quote: {
      count: unanswered.length,
      oldest: unanswered.slice(0, 5).map((r) => ({ id: r.id, display_id: r.display_id, item_type: r.item_type, buyer_name: r.buyer_name, created_at: r.created_at })),
    },
    workshops_to_check: profiles.filter((p) => !p.verified_at).length,
    counts: Object.fromEntries(open),
    open_disputes: disputes[1],
    verified_workshops: profiles.filter((p) => p.verified_at).length,
    last_30_days: {
      orders: orders.length, completed: done.length, sales: done.reduce((n, o) => n + o.total, 0),
      quote_requests: requests.length,
      accepted_share: requests.length ? requests.filter((r) => r.status === "accepted").length / requests.length : null,
      median_hours_to_first_quote: waits.length ? Math.round(waits[Math.floor(waits.length / 2)] * 10) / 10 : null,
    },
  })
}
