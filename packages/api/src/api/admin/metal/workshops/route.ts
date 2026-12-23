import type { PermissionMap } from "@mercurjs/types"
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ratingsBySeller } from "../../../../lib/ratings"
import { allows } from "../../../../lib/access"
import { services } from "../../../../lib/services"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: sellers }, profiles, ratings] = await Promise.all([
    query.graph({ entity: "seller", fields: ["id", "name", "handle", "email", "status", "created_at"] }),
    services(req.scope).workshops.listWorkshopProfiles({}, { take: 1000 }),
    ratingsBySeller(req.scope),
  ])
  // Identity details are for the people who check workshops.
  const checks = allows((req as unknown as { permissions?: PermissionMap }).permissions, "metal_workshops", "manage")
  const shown = (p: (typeof profiles)[number] | undefined) =>
    p && !checks ? { ...p, owner_id_number: null, kra_pin: null, documents: null } : p ?? null
  res.json({
    workshops: (sellers as { id: string }[]).map((s) => ({
      ...s, profile: shown(profiles.find((p) => p.seller_id === s.id)), rating: ratings.get(s.id) ?? null,
    })),
  })
}
