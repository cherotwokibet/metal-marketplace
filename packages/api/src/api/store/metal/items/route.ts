import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadCatalogue } from "../../../../lib/catalogue"
import { ratingsBySeller } from "../../../../lib/ratings"
import { services } from "../../../../lib/services"
import { offeredFor } from "../../../../lib/site-work"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [items, ratings, offered] = await Promise.all([
    loadCatalogue(req.scope), ratingsBySeller(req.scope), services(req.scope).site.listSiteServices({ is_active: true }, { take: 5000 }),
  ])
  res.json({ items: items.map((i) => ({ ...i, rating: ratings.get(i.workshop.id) ?? null, services: offeredFor(offered.filter((s) => s.seller_id === i.workshop.id), i.size_class) })) })
}
