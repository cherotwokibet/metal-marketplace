import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { blocked } from "../../../../../lib/schemas"
import { setBuyerBlockedWorkflow } from "../../../../../workflows/desk-admin"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await setBuyerBlockedWorkflow(req.scope).run({
    input: { buyer_id: req.params.id, is_blocked: parse(blocked, req.body).is_blocked },
  })
  res.json({ buyer: { id: result.id, refusals: result.refusals, is_blocked: result.is_blocked } })
}
