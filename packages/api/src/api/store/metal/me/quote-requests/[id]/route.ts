import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notFound } from "../../../../../../lib/errors"
import { services } from "../../../../../../lib/services"
import { publicWorkshops } from "../../../../../../lib/workshop-view"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { quotes } = services(req.scope)
  const [request] = await quotes.listQuoteRequests({ id: req.params.id, customer_id: req.auth_context.actor_id })
  if (!request) throw notFound("Quote request not found")
  const [sent, invites, messages, workshops] = await Promise.all([
    quotes.listQuotes({ request_id: request.id }, { order: { total: "ASC" } }),
    quotes.listQuoteInvites({ request_id: request.id }),
    quotes.listQuoteMessages({ request_id: request.id }, { order: { created_at: "ASC" }, take: 500 }),
    publicWorkshops(req.scope),
  ])
  res.json({
    request: {
      ...request,
      workshops: invites.map((i) => {
        const w = workshops.find((x) => x.id === i.seller_id)
        return {
          seller_id: i.seller_id, name: w?.name ?? "Workshop", handle: w?.handle ?? null, rating: w?.rating ?? null,
          quote: sent.find((q) => q.seller_id === i.seller_id) ?? null,
          messages: messages.filter((m) => m.seller_id === i.seller_id),
        }
      }),
    },
  })
}
