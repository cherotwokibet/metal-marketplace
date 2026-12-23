import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ratingsBySeller } from "../../../../lib/ratings"
import { services } from "../../../../lib/services"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: sellers }, profiles, ratings] = await Promise.all([
    query.graph({ entity: "seller", fields: ["id", "name", "handle", "email", "status", "created_at"] }),
    services(req.scope).workshops.listWorkshopProfiles({}, { take: 1000 }),
    ratingsBySeller(req.scope),
  ])
  res.json({
    workshops: (sellers as { id: string }[]).map((s) => ({
      ...s, profile: profiles.find((p) => p.seller_id === s.id) ?? null, rating: ratings.get(s.id) ?? null,
    })),
  })
}
