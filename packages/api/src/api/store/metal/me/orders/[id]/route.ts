import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const order = await findOrder(req.scope, req.params.id, { customer_id: req.auth_context.actor_id })
  const { data } = await req.scope.resolve("query").graph({
    entity: "order", fields: ["reviews.id", "reviews.rating", "reviews.status"], filters: { id: order.order_id },
  })
  const reviews = (data[0] as unknown as { reviews?: { rating: number }[] })?.reviews ?? []
  res.json({ order: { ...(await orderDetail(req.scope, order, "buyer")), my_rating: reviews[0]?.rating ?? null } })
}
