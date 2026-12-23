import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"
import { moveOrder } from "../../../../../../lib/schemas"
import { moveOrderWorkflow } from "../../../../../../workflows/move-order"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await moveOrderWorkflow(req.scope).run({
    input: { ...parse(moveOrder, req.body), order_id: req.params.id, actor: "admin", actor_id: req.auth_context.actor_id },
  })
  res.json({ order: await orderDetail(req.scope, await findOrder(req.scope, req.params.id), "admin") })
}
