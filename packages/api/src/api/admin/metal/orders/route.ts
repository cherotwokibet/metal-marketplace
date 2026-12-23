import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ORDER_STATUSES, type DeskStatus } from "../../../../lib/order-status"
import { orderRows } from "../../../../lib/order-view"
import { services } from "../../../../lib/services"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { desk, phones } = services(req.scope)
  const status = String(req.query.status ?? "") as DeskStatus
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const [orders, count] = await desk.listAndCountDeskOrders(
    ORDER_STATUSES.includes(status) ? { status } : {},
    // The confirmation queue is worked oldest first; everything else reads newest first.
    { order: { created_at: status === "placed" ? "ASC" : "DESC" }, take: 50, skip: offset }
  )
  const buyers = await phones.listBuyers({ customer_id: orders.map((o) => o.customer_id) }, { take: 50 })
  const rows = await orderRows(req.scope, orders)
  res.json({
    count, offset,
    orders: rows.map((o) => ({ ...o, buyer_refusals: buyers.find((b) => b.customer_id === o.customer_id)?.refusals ?? 0 })),
  })
}
