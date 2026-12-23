import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { quoteRequest } from "../../../../../lib/schemas"
import { services } from "../../../../../lib/services"
import { createQuoteRequestWorkflow } from "../../../../../workflows/quotes"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { quotes } = services(req.scope)
  const requests = await quotes.listQuoteRequests(
    { customer_id: req.auth_context.actor_id }, { order: { created_at: "DESC" }, take: 100 }
  )
  const sent = await quotes.listQuotes({ request_id: requests.map((r) => r.id) }, { take: 1000 })
  res.json({ requests: requests.map((r) => ({ ...r, quote_count: sent.filter((q) => q.request_id === r.id).length })) })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await createQuoteRequestWorkflow(req.scope).run({
    input: { ...parse(quoteRequest, req.body), customer_id: req.auth_context.actor_id },
  })
  res.status(201).json({ request: result.request, workshops_asked: result.seller_ids.length })
}
