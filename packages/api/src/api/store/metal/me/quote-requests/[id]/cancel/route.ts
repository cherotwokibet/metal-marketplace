import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelQuoteRequestWorkflow } from "../../../../../../../workflows/quotes"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await cancelQuoteRequestWorkflow(req.scope).run({ input: { request_id: req.params.id, customer_id: req.auth_context.actor_id } })
  res.json({ ok: true })
}
