import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadCatalogue } from "../../../../lib/catalogue"
import { ratingsBySeller } from "../../../../lib/ratings"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [items, ratings] = await Promise.all([loadCatalogue(req.scope), ratingsBySeller(req.scope)])
  res.json({ items: items.map((i) => ({ ...i, rating: ratings.get(i.workshop.id) ?? null })) })
}
