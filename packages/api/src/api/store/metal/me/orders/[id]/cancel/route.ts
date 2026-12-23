import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../../lib/errors"
import { findOrder } from "../../../../../../../lib/find-order"
import { reason } from "../../../../../../../lib/schemas"
import { moveOrderWorkflow } from "../../../../../../../workflows/move-order"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const actor_id = req.auth_context.actor_id
  const order = await findOrder(req.scope, req.params.id, { customer_id: actor_id })
  await moveOrderWorkflow(req.scope).run({
    input: { order_id: order.order_id, to: "cancelled", actor: "buyer", actor_id, note: parse(reason, req.body).reason },
  })
  res.json({ ok: true })
}
