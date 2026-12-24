import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../../lib/errors"
import { findOrder } from "../../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../../lib/order-view"
import { sheetAnswer } from "../../../../../../../lib/schemas"
import { answerJobSheetWorkflow } from "../../../../../../../workflows/job-sheets"

/** The buyer agrees to the job sheet, or says what should change. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { order_id, customer_id } = await findOrder(req.scope, req.params.id, { customer_id: req.auth_context.actor_id })
  await answerJobSheetWorkflow(req.scope).run({
    input: { ...parse(sheetAnswer, req.body), order_id, actor: "buyer", actor_id: customer_id },
  })
  res.json({ order: await orderDetail(req.scope, await findOrder(req.scope, order_id), "buyer") })
}
