import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"
import { payment } from "../../../../../../lib/schemas"
import { recordPaymentWorkflow } from "../../../../../../workflows/record-payment"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await recordPaymentWorkflow(req.scope).run({
    input: { ...parse(payment, req.body), order_id: req.params.id, recorded_by: req.auth_context.actor_id },
  })
  res.status(201).json({ order: await orderDetail(req.scope, await findOrder(req.scope, req.params.id), "admin") })
}
