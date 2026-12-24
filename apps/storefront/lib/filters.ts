import { fromPrice } from "./format"
import type { Item } from "./types"

export type Filters = { category?: string; q?: string; material?: string; ready?: string; sort?: string }

export const READY = [["3", "3 days or less"], ["7", "A week or less"]] as const
export const SORTS = [["", "Our order"], ["soonest", "Ready soonest"], ["price", "Lowest price"], ["rating", "Best rated"]] as const

export const materialsOf = (items: Item[]) => [...new Set(items.flatMap((i) => i.material ?? []))].sort()

export function filterItems(items: Item[], f: Filters): Item[] {
  const words = (f.q ?? "").toLowerCase().split(/\s+/).filter(Boolean)
  const found = items.filter((i) => {
    const text = [i.title, i.description, i.material, i.finish, i.workshop.name, ...i.categories.map((c) => c.name)].join(" ").toLowerCase()
    return (!f.category || i.categories.some((c) => c.handle === f.category))
      && (!f.material || i.material === f.material)
      && (!Number(f.ready) || i.lead_time_days <= Number(f.ready))
      && words.every((w) => text.includes(w))
  })
  const by: Record<string, (a: Item, b: Item) => number> = {
    soonest: (a, b) => a.lead_time_days - b.lead_time_days,
    price: (a, b) => fromPrice(a.pricing) - fromPrice(b.pricing),
    rating: (a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0),
  }
  return f.sort && by[f.sort] ? found.toSorted(by[f.sort]) : found
}
