import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { notFound, parse } from "../../../../../lib/errors"
import { offerPricing } from "../../../../../lib/schemas"
import { sellerOf } from "../../../../../lib/vendor"
import { saveOfferPricingWorkflow } from "../../../../../workflows/workshops"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = sellerOf(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "offer", fields: ["id"], filters: { id: req.params.offer_id, seller_id } })
  if (!data.length) throw notFound("Product not found")
  const { result } = await saveOfferPricingWorkflow(req.scope).run({
    input: { ...parse(offerPricing, req.body), offer_id: req.params.offer_id, seller_id },
  })
  res.json({ rule: result })
}
