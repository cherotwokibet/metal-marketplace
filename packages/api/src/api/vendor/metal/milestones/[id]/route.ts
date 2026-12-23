import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { milestone } from "../../../../../lib/schemas"
import { sellerOf } from "../../../../../lib/vendor"
import { finishMilestoneWorkflow } from "../../../../../workflows/quotes"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await finishMilestoneWorkflow(req.scope).run({
    input: { ...parse(milestone, req.body), milestone_id: req.params.id, seller_id: sellerOf(req).seller_id },
  })
  res.json({ milestone: result })
}
