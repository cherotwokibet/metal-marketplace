import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"
import { staffSheetAnswer } from "../../../../../../lib/schemas"
import { answerJobSheetWorkflow } from "../../../../../../workflows/job-sheets"

/** Staff read the sheet to a buyer on the phone and record the answer. The note says how they gave it. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { order_id } = await findOrder(req.scope, req.params.id)
  await answerJobSheetWorkflow(req.scope).run({
    input: { ...parse(staffSheetAnswer, req.body), order_id, actor: "admin", actor_id: req.auth_context.actor_id },
  })
  res.json({ order: await orderDetail(req.scope, await findOrder(req.scope, order_id), "admin") })
}
