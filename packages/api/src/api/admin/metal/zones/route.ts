import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../lib/errors"
import { zone } from "../../../../lib/schemas"
import { services } from "../../../../lib/services"
import { saveZoneWorkflow } from "../../../../workflows/desk-admin"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ zones: await services(req.scope).desk.listDeliveryZones({}, { order: { kind: "ASC", rate_m: "ASC" }, take: 200 }) })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await saveZoneWorkflow(req.scope).run({ input: parse(zone, req.body) })
  res.json({ zone: result })
}
