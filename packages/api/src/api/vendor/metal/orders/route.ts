import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { orderRows } from "../../../../lib/order-view"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  // Unconfirmed orders are left out, so nobody starts cutting before the buyer has said yes.
  const orders = await services(req.scope).desk.listDeskOrders(
    { seller_id: sellerOf(req).seller_id, status: { $ne: "placed" } }, { order: { created_at: "DESC" }, take: 200 }
  )
  res.json({ orders: await orderRows(req.scope, orders) })
}
