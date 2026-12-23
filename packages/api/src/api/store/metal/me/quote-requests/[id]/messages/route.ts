import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { invalid, notFound, parse } from "../../../../../../../lib/errors"
import { message } from "../../../../../../../lib/schemas"
import { services } from "../../../../../../../lib/services"
import { postMessageWorkflow } from "../../../../../../../workflows/quotes"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { body, seller_id } = parse(message, req.body)
  if (!seller_id) throw invalid("Choose a workshop to message")
  const [mine] = await services(req.scope).quotes.listQuoteRequests({ id: req.params.id, customer_id: req.auth_context.actor_id })
  if (!mine) throw notFound("Quote request not found")
  const { result } = await postMessageWorkflow(req.scope).run({ input: { request_id: mine.id, seller_id, sender: "buyer", body } })
  res.status(201).json({ message: result })
}
