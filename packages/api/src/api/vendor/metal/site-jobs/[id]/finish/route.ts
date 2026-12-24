import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findWorkshopSiteJob } from "../../../../../../lib/find-order"
import { finishSiteJob } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { finishSiteJobWorkflow } from "../../../../../../workflows/site-jobs"

/** The work is done and paid for. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id, member_id } = sellerOf(req)
  const { id, order_id } = await findWorkshopSiteJob(req.scope, req.params.id, seller_id)
  const { result } = await finishSiteJobWorkflow(req.scope).run({ input: { ...parse(finishSiteJob, req.body), job_id: id, order_id, recorded_by: member_id } })
  res.json(result)
}
