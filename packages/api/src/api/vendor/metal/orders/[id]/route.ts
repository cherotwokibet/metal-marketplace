import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findWorkshopOrder } from "../../../../../lib/find-order"
import { orderDetail } from "../../../../../lib/order-view"
import { sellerOf } from "../../../../../lib/vendor"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const order = await findWorkshopOrder(req.scope, req.params.id, sellerOf(req).seller_id)
  res.json({ order: await orderDetail(req.scope, order, "workshop") })
}
