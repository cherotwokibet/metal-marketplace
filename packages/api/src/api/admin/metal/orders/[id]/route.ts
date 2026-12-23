import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findOrder } from "../../../../../lib/find-order"
import { orderDetail } from "../../../../../lib/order-view"
import { services } from "../../../../../lib/services"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const order = await findOrder(req.scope, req.params.id)
  const [buyer] = await services(req.scope).phones.listBuyers({ customer_id: order.customer_id })
  res.json({
    order: await orderDetail(req.scope, order, "admin"),
    buyer: buyer ? { id: buyer.id, refusals: buyer.refusals, is_blocked: buyer.is_blocked } : null,
  })
}
