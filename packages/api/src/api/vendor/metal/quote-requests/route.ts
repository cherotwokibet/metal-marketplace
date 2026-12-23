import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { quotes } = services(req.scope)
  const { seller_id } = sellerOf(req)
  const invites = await quotes.listQuoteInvites({ seller_id }, { order: { created_at: "DESC" }, take: 200 })
  const ids = invites.map((i) => i.request_id)
  const [requests, mine, messages] = await Promise.all([
    quotes.listQuoteRequests({ id: ids }, { order: { created_at: "DESC" }, take: 200 }),
    quotes.listQuotes({ request_id: ids, seller_id }, { take: 200 }),
    quotes.listQuoteMessages({ request_id: ids, seller_id }, { order: { created_at: "ASC" }, take: 2000 }),
  ])
  res.json({
    requests: requests.map(({ buyer_phone, accepted_quote_id, customer_id: _c, ...r }) => {
      const quote = mine.find((q) => q.request_id === r.id) ?? null
      const won = !!quote && quote.id === accepted_quote_id
      return {
        ...r, won,
        // The phone number and exact spot open up only for the workshop that wins the job.
        buyer_name: won ? r.buyer_name : r.buyer_name.split(" ")[0],
        buyer_phone: won ? buyer_phone : null,
        lat: won ? r.lat : null, lng: won ? r.lng : null, order_id: won ? r.order_id : null,
        quote, messages: messages.filter((m) => m.request_id === r.id),
      }
    }),
  })
}
