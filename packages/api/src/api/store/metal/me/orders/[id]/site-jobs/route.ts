import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../../lib/errors"
import { findOrder } from "../../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../../lib/order-view"
import { askSiteJob } from "../../../../../../../lib/schemas"
import { askSiteJobWorkflow } from "../../../../../../../workflows/site-jobs"

/** The buyer asks for a repair, fitting or upkeep on this order. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { order_id, customer_id } = await findOrder(req.scope, req.params.id, { customer_id: req.auth_context.actor_id })
  await askSiteJobWorkflow(req.scope).run({ input: { ...parse(askSiteJob, req.body), order_id, customer_id } })
  res.status(201).json({ order: await orderDetail(req.scope, await findOrder(req.scope, order_id), "buyer") })
}
