import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export type Rating = { average: number; count: number }

type Row = { id: string; reviews?: { id: string; rating: number; status: string }[] | null }

/** Averages only published reviews; Mercur's own average also counts ones staff haven't checked. */
export async function ratingsBySeller(container: MedusaContainer): Promise<Map<string, Rating>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "seller", fields: ["id", "reviews.id", "reviews.rating", "reviews.status"] })
  const out = new Map<string, Rating>()
  for (const s of data as unknown as Row[]) {
    const published = (s.reviews ?? []).filter((r) => r?.status === "published")
    if (published.length) {
      const sum = published.reduce((n, r) => n + Number(r.rating), 0)
      out.set(s.id, { average: Math.round((sum / published.length) * 10) / 10, count: published.length })
    }
  }
  return out
}
