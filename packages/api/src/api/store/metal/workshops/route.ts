import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { publicWorkshops } from "../../../../lib/workshop-view"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ workshops: await publicWorkshops(req.scope) })
}
