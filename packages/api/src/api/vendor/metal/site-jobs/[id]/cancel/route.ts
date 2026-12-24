import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findWorkshopSiteJob } from "../../../../../../lib/find-order"
import { reason } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { answerSiteJobWorkflow } from "../../../../../../workflows/site-jobs"

/** The workshop can't do this work. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = sellerOf(req)
  const { id, order_id } = await findWorkshopSiteJob(req.scope, req.params.id, seller_id)
  const { result } = await answerSiteJobWorkflow(req.scope).run({ input: { answer: "cancelled", note: parse(reason, req.body).reason, job_id: id, order_id, actor: "workshop" } })
  res.json(result)
}
