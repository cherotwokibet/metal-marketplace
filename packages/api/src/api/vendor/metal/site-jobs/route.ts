import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { siteJobList } from "../../../../lib/site-jobs-view"
import { sellerOf } from "../../../../lib/vendor"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ jobs: await siteJobList(req.scope, { seller_id: sellerOf(req).seller_id }) })
}
