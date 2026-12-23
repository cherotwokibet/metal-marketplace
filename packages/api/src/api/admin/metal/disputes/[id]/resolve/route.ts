import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { resolution } from "../../../../../../lib/schemas"
import { updateDisputeWorkflow } from "../../../../../../workflows/desk-admin"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await updateDisputeWorkflow(req.scope).run({ input: { ...parse(resolution, req.body), dispute_id: req.params.id } })
  res.json({ dispute: result })
}
