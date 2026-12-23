import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { notFound, parse } from "../../../../../lib/errors"
import { workshopAdmin } from "../../../../../lib/schemas"
import { saveWorkshopProfileWorkflow } from "../../../../../workflows/workshops"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id"], filters: { id: seller_id } })
  if (!data.length) throw notFound("Workshop not found")
  const { result } = await saveWorkshopProfileWorkflow(req.scope).run({ input: { ...parse(workshopAdmin, req.body), seller_id } })
  res.json({ profile: result })
}
