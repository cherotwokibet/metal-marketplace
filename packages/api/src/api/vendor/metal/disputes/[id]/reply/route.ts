import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { reply } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { updateDisputeWorkflow } from "../../../../../../workflows/desk-admin"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await updateDisputeWorkflow(req.scope).run({
    input: { ...parse(reply, req.body), dispute_id: req.params.id, seller_id: sellerOf(req).seller_id },
  })
  res.json({ dispute: result })
}
