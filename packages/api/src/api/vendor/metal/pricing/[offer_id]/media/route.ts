import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { offerMedia } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { saveOfferMediaWorkflow } from "../../../../../../workflows/item-media"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await saveOfferMediaWorkflow(req.scope).run({
    input: { ...parse(offerMedia, req.body), offer_id: req.params.offer_id, seller_id: sellerOf(req).seller_id },
  })
  res.json(result)
}
