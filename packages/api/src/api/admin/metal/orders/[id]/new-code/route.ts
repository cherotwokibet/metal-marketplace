import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { reissueCodeWorkflow } from "../../../../../../workflows/move-order"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await reissueCodeWorkflow(req.scope).run({ input: { order_id: req.params.id } })
  res.json({ ok: true })
}
