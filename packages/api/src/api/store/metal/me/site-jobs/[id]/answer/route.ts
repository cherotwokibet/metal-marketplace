import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../../lib/errors"
import { findSiteJob } from "../../../../../../../lib/find-order"
import { answerSiteJob } from "../../../../../../../lib/schemas"
import { answerSiteJobWorkflow } from "../../../../../../../workflows/site-jobs"

/** The buyer agrees to the workshop's price, or calls the work off. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { id, order_id } = await findSiteJob(req.scope, req.params.id, { customer_id: req.auth_context.actor_id })
  const { result } = await answerSiteJobWorkflow(req.scope).run({ input: { ...parse(answerSiteJob, req.body), job_id: id, order_id, actor: "buyer" } })
  res.json(result)
}
