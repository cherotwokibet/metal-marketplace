import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"

type Row = {
  id: string; sku: string
  product: { title: string; thumbnail: string | null; status: string } | null
  prices: { amount: number; currency_code: string }[] | null
}

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = sellerOf(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "offer",
    fields: ["id", "sku", "product.title", "product.thumbnail", "product.status", "prices.amount", "prices.currency_code"],
    filters: { seller_id },
  })
  const rules = await services(req.scope).pricing.listOfferPricings({ seller_id }, { take: 5000 })
  res.json({
    offers: (data as unknown as Row[]).map((o) => ({
      offer_id: o.id, sku: o.sku, title: o.product?.title ?? o.sku, thumbnail: o.product?.thumbnail ?? null,
      status: o.product?.status ?? null,
      listed_price: o.prices?.find((p) => p.currency_code === "kes")?.amount ?? null,
      rule: rules.find((r) => r.offer_id === o.id) ?? null,
    })),
  })
}
