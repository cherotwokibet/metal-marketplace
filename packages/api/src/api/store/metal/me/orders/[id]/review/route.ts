import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createReviewWorkflow } from "@mercurjs/core/workflows"
import { notAllowed, parse } from "../../../../../../../lib/errors"
import { findOrder } from "../../../../../../../lib/find-order"
import { review } from "../../../../../../../lib/schemas"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customer_id = req.auth_context.actor_id
  const order = await findOrder(req.scope, req.params.id, { customer_id })
  if (order.status !== "completed") throw notAllowed("You can review the workshop once you have the item")
  const { rating, note } = parse(review, req.body)
  await createReviewWorkflow(req.scope).run({
    input: { customer_id, order_id: order.order_id, reference: "seller", reference_id: order.seller_id, rating, customer_note: note },
  })
  res.status(201).json({ ok: true })
}
