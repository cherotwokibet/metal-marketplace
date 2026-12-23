import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const disputes = await services(req.scope).desk.listDisputes(
    { seller_id: sellerOf(req).seller_id }, { order: { created_at: "DESC" }, take: 200 }
  )
  res.json({ disputes })
}
