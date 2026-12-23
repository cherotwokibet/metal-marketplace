import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../../lib/errors"
import { acceptQuote } from "../../../../../../../lib/schemas"
import { acceptQuoteWorkflow } from "../../../../../../../workflows/quotes"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await acceptQuoteWorkflow(req.scope).run({
    input: { quote_id: req.params.id, customer_id: req.auth_context.actor_id, ...parse(acceptQuote, req.body) },
  })
  res.status(201).json({ order_id: result.order_id, display_no: result.display_no })
}
