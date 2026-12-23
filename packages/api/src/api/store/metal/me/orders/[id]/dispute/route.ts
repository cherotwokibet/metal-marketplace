import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../../lib/errors"
import { dispute } from "../../../../../../../lib/schemas"
import { openDisputeWorkflow } from "../../../../../../../workflows/desk-admin"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await openDisputeWorkflow(req.scope).run({
    input: { ...parse(dispute, req.body), order_id: req.params.id, customer_id: req.auth_context.actor_id },
  })
  res.status(201).json({ dispute: result })
}
