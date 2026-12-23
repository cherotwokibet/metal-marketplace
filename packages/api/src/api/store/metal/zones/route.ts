import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { services } from "../../../../lib/services"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const zones = await services(req.scope).desk.listDeliveryZones({ is_active: true }, { order: { rate_m: "ASC" }, take: 200 })
  res.json({ zones })
}
