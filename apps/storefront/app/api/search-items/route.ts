import { getItems } from "@/lib/server"
import type { SearchItem } from "@/lib/search"

export const dynamic = "force-dynamic"

/** What the search box needs to answer while someone types. The same public list as the shop, without the extras. */
export async function GET() {
  try {
    const items: SearchItem[] = (await getItems()).map((i) => ({
      offer_id: i.offer_id, handle: i.handle, title: i.title, description: i.description, thumbnail: i.thumbnail, categories: i.categories,
      workshop: i.workshop, pricing: i.pricing, size_class: i.size_class, lead_time_days: i.lead_time_days, material: i.material, gauge: i.gauge, finish: i.finish,
    }))
    return Response.json({ items }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=600" } })
  } catch {
    return Response.json({ message: "The shop isn't answering" }, { status: 503 })
  }
}
