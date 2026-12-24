import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findOrder } from "../../../../../../lib/find-order"
import { orderMessage } from "../../../../../../lib/schemas"
import { postOrderMessageWorkflow } from "../../../../../../workflows/job-sheets"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { order_id } = await findOrder(req.scope, req.params.id)
  const { result } = await postOrderMessageWorkflow(req.scope).run({
    input: { ...parse(orderMessage, req.body), order_id, sender: "admin", sender_id: req.auth_context.actor_id },
  })
  res.status(201).json({ message: { id: result.id } })
}
