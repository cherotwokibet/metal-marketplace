import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { siteJobList } from "../../../../lib/site-jobs-view"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ jobs: await siteJobList(req.scope) })
}
