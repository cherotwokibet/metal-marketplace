import type { MetadataRoute } from "next"
import { getItems, getWorkshops } from "@/lib/server"
import { site } from "@/lib/site"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [items, workshops] = await Promise.all([getItems(), getWorkshops()])
  return [
    ...["", "/items", "/quote", "/workshops", "/refunds", "/terms", "/privacy"],
    ...new Set(items.map((i) => `/items/${i.handle}`)),
    ...workshops.map((w) => `/workshops/${w.handle}`),
  ].map((path) => ({ url: `${site.url}${path}` }))
}
