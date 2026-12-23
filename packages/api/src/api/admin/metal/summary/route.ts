import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ORDER_STATUSES } from "../../../../lib/order-status"
import { services } from "../../../../lib/services"

/** The plan's pilot KPIs, over the last 30 days. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { desk, quotes, workshops } = services(req.scope)
  const since = { created_at: { $gte: new Date(Date.now() - 30 * 86_400_000) } }
  const [orders, open, requests, sent, disputes, verified] = await Promise.all([
    desk.listDeskOrders(since, { take: 10_000 }),
    Promise.all(ORDER_STATUSES.map(async (status) => [status, (await desk.listAndCountDeskOrders({ status }, { take: 1 }))[1]] as const)),
    quotes.listQuoteRequests(since, { take: 10_000 }),
    quotes.listQuotes(since, { take: 10_000, order: { created_at: "ASC" } }),
    desk.listAndCountDisputes({ status: "open" }, { take: 1 }),
    workshops.listAndCountWorkshopProfiles({ verified_at: { $ne: null } }, { take: 1 }),
  ])
  const done = orders.filter((o) => o.status === "completed")
  const waits = requests
    .map((r) => sent.find((q) => q.request_id === r.id && q.created_at >= r.created_at))
    .flatMap((q) => (q ? [(+new Date(q.created_at) - +new Date(requests.find((r) => r.id === q.request_id)!.created_at)) / 3_600_000] : []))
    .sort((a, b) => a - b)
  res.json({
    counts: Object.fromEntries(open),
    open_disputes: disputes[1],
    verified_workshops: verified[1],
    last_30_days: {
      orders: orders.length, completed: done.length, sales: done.reduce((n, o) => n + o.total, 0),
      quote_requests: requests.length,
      accepted_share: requests.length ? requests.filter((r) => r.status === "accepted").length / requests.length : null,
      median_hours_to_first_quote: waits.length ? Math.round(waits[Math.floor(waits.length / 2)] * 10) / 10 : null,
    },
  })
}
