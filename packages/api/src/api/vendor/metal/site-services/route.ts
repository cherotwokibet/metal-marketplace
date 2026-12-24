import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../lib/errors"
import { siteService } from "../../../../lib/schemas"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"
import { saveSiteServiceWorkflow } from "../../../../workflows/site-jobs"

/** What this workshop does at a buyer's place, and what it charges. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ services: await services(req.scope).site.listSiteServices({ seller_id: sellerOf(req).seller_id }) })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await saveSiteServiceWorkflow(req.scope).run({ input: { ...parse(siteService, req.body), seller_id: sellerOf(req).seller_id } })
  res.json({ service: result })
}
