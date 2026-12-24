import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { lastDays } from "../../../../lib/last-days"
import { ORDER_STATUSES } from "../../../../lib/order-status"
import { orderRows, waitingForReply } from "../../../../lib/order-view"
import { ratingsBySeller } from "../../../../lib/ratings"
import { siteJobList } from "../../../../lib/site-jobs-view"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"

const DONE = ["completed", "cancelled"]

/** The workshop's home page: what to do next. Unconfirmed orders are left out, as everywhere else in this panel. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = sellerOf(req)
  const { desk, payments, pricing, quotes, workshops } = services(req.scope)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [orders, invites, { data: offers }, rules, disputes, [profile], ratings, commission] = await Promise.all([
    desk.listDeskOrders({ seller_id, confirmed_at: { $ne: null } }, { order: { created_at: "ASC" }, take: 10_000 }),
    quotes.listQuoteInvites({ seller_id }, { take: 1000 }),
    query.graph({ entity: "offer", fields: ["id"], filters: { seller_id } }),
    pricing.listOfferPricings({ seller_id }, { take: 5000 }),
    desk.listDisputes({ seller_id, status: "open" }, { take: 200 }),
    workshops.listWorkshopProfiles({ seller_id }),
    ratingsBySeller(req.scope),
    payments.listCommissionEntries({ seller_id, status: ["due", "invoiced"] }, { take: 10_000 }),
  ])
  const ids = invites.map((i) => i.request_id)
  const [open, mine] = ids.length
    ? await Promise.all([quotes.listQuoteRequests({ id: ids, status: "open" }, { order: { created_at: "ASC" }, take: 1000 }), quotes.listQuotes({ request_id: ids, seller_id }, { take: 1000 })])
    : [[], []]
  const unquoted = open.filter((r) => !mine.some((q) => q.request_id === r.id))
  const live = orders.filter((o) => !DONE.includes(o.status))
  const received = live.length ? await payments.listPaymentRecords({ order_id: live.map((o) => o.order_id), voided_at: null }, { take: 10_000 }) : []
  const month = Date.now() - 30 * 86_400_000
  const done = orders.filter((o) => o.status === "completed" && o.completed_at && +new Date(o.completed_at) > month)
  const waiting = await waitingForReply(req.scope, orders)
  const toStart = await orderRows(req.scope, orders.filter((o) => o.status === "confirmed").slice(0, 5))
  const row = (o: Pick<(typeof orders)[number], "order_id" | "display_no" | "status" | "method" | "total" | "created_at">) => ({ order_id: o.order_id, display_no: o.display_no, status: o.status, method: o.method, total: o.total, created_at: o.created_at })
  const visits = await siteJobList(req.scope, { seller_id })
  res.json({
    verified: !!profile?.verified_at,
    rating: ratings.get(seller_id) ?? null,
    counts: Object.fromEntries(ORDER_STATUSES.filter((s) => s !== "placed").map((s) => [s, orders.filter((o) => o.status === s).length])),
    to_start: toStart.map((o) => ({ ...row(o), agreement: o.agreement })),
    to_reply: orders.filter((o) => waiting.has(o.order_id)).map((o) => ({ ...row(o), waiting_since: waiting.get(o.order_id) })),
    in_hand: live.filter((o) => o.status !== "confirmed").slice(0, 5).map(row),
    to_quote: { count: unquoted.length, oldest: unquoted.slice(0, 5).map((r) => ({ id: r.id, display_id: r.display_id, item_type: r.item_type, quantity: r.quantity, created_at: r.created_at })) },
    site_to_price: visits.filter((j) => j.status === "asked").slice(0, 5),
    site_booked: visits.filter((j) => j.status === "agreed").sort((a, b) => (a.visit_on ?? "9").localeCompare(b.visit_on ?? "9")).slice(0, 5),
    problems_to_answer: disputes.filter((d) => !d.workshop_reply).length,
    items_without_price: offers.filter((o) => !rules.some((r) => r.offer_id === o.id)).length,
    on_open_orders: { expected: live.reduce((n, o) => n + o.total, 0), received: received.reduce((n, p) => n + p.amount, 0) },
    sales_by_day: lastDays(done, (o) => o.completed_at, (o) => o.total),
    still_to_collect: live.reduce((n, o) => n + o.total, 0) - received.reduce((n, p) => n + p.amount, 0),
    commission_owed: commission.reduce((n, c) => n + c.amount, 0),
    last_30_days: { completed: done.length, sales: done.reduce((n, o) => n + o.total, 0) },
  })
}
