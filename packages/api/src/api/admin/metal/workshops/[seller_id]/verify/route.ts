import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { verifyWorkshopWorkflow } from "../../../../../../workflows/workshops"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await verifyWorkshopWorkflow(req.scope).run({
    input: { seller_id: req.params.seller_id, verified_by: req.auth_context.actor_id },
  })
  res.json({ profile: result })
}
