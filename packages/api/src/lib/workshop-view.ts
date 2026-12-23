import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ratingsBySeller } from "./ratings"
import { services } from "./services"

/** What buyers see. The phone number is left out: contacts open up once there is an order. */
export async function publicWorkshops(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const profiles = await services(container).workshops.listWorkshopProfiles({ verified_at: { $ne: null } }, { take: 1000 })
  if (!profiles.length) return []
  const [{ data }, ratings] = await Promise.all([
    query.graph({
      entity: "seller", fields: ["id", "name", "handle", "description", "logo"],
      filters: { id: profiles.map((p) => p.seller_id), status: "open" } as never,
    }),
    ratingsBySeller(container),
  ])
  return (data as { id: string; name: string; handle: string; description: string | null; logo: string | null }[]).map((s) => {
    const p = profiles.find((x) => x.seller_id === s.id)!
    return {
      ...s, address: p.address, opening_hours: p.opening_hours, lat: p.lat, lng: p.lng,
      categories: p.categories as unknown as string[], work_photos: (p.work_photos as unknown as string[] | null) ?? [],
      verified_at: p.verified_at, rating: ratings.get(s.id) ?? null,
    }
  })
}
