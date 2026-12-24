import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findWorkshopSiteJob } from "../../../../../../lib/find-order"
import { offerSiteJob } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { offerSiteJobWorkflow } from "../../../../../../workflows/site-jobs"

/** The workshop names a price and a day. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = sellerOf(req)
  const { id, order_id } = await findWorkshopSiteJob(req.scope, req.params.id, seller_id)
  const { result } = await offerSiteJobWorkflow(req.scope).run({ input: { ...parse(offerSiteJob, req.body), job_id: id, order_id } })
  res.json(result)
}
