import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { services } from "../../../../lib/services"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const failed = req.query.failed === "true"
  res.json({
    alerts: await services(req.scope).alerts.listAlertLogs(
      failed ? { status: ["failed", "not_configured"] } : {}, { order: { created_at: "DESC" }, take: 100 }
    ),
  })
}
