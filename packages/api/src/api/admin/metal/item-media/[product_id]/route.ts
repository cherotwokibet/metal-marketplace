import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { productMedia } from "../../../../../lib/schemas"
import { saveProductMediaWorkflow } from "../../../../../workflows/item-media"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { media } = parse(productMedia, req.body)
  await saveProductMediaWorkflow(req.scope).run({ input: { product_id: req.params.product_id, media } })
  res.json({ media })
}
