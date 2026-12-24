import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findOrder, findWorkshopOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"
import { jobSheet } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { sendJobSheetWorkflow } from "../../../../../../workflows/job-sheets"

/** The workshop writes down what it will make, by when and for how much. Sending again makes a new version. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id, member_id } = sellerOf(req)
  const { order_id } = await findWorkshopOrder(req.scope, req.params.id, seller_id)
  await sendJobSheetWorkflow(req.scope).run({ input: { ...parse(jobSheet, req.body), order_id, sent_by: member_id } })
  res.status(201).json({ order: await orderDetail(req.scope, await findOrder(req.scope, order_id), "workshop") })
}
