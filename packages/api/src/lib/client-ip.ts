import type { MedusaRequest } from "@medusajs/framework/http"
import { sameCode } from "./codes"

/**
 * The storefront's server calls this API for its visitors, so it passes their address along.
 * That header counts only with the shared secret; otherwise anyone could dodge the SMS limits.
 */
export function clientIp(req: MedusaRequest): string | null {
  const secret = process.env.STOREFRONT_SECRET
  const fromStorefront = !!secret && sameCode(String(req.headers["x-storefront-secret"] ?? ""), secret)
  const visitor = fromStorefront ? String(req.headers["x-visitor-ip"] ?? "") : ""
  return visitor || req.ip || null
}
