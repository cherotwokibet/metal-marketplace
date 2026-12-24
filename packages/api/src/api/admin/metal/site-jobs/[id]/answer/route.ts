import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findSiteJob } from "../../../../../../lib/find-order"
import { staffAnswerSiteJob } from "../../../../../../lib/schemas"
import { answerSiteJobWorkflow } from "../../../../../../workflows/site-jobs"

/** Staff read the price to a buyer on the phone and record the answer. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { id, order_id } = await findSiteJob(req.scope, req.params.id)
  const { result } = await answerSiteJobWorkflow(req.scope).run({ input: { ...parse(staffAnswerSiteJob, req.body), job_id: id, order_id, actor: "admin" } })
  res.json(result)
}
