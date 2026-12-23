import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"
import { notAllowed } from "./errors"

/** Mercur's /vendor middleware has already checked that this member belongs to the seller. */
export function sellerOf(req: AuthenticatedMedusaRequest) {
  const context = (req as unknown as { seller_context?: { seller_id: string } }).seller_context
  if (!context) throw notAllowed("Choose a workshop first")
  return { seller_id: context.seller_id, member_id: req.auth_context.actor_id }
}
