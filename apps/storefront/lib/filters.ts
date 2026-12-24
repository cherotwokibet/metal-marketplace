import { fromPrice } from "./format"
import type { Hit } from "./search"
import type { Item } from "./types"

export type Filters = { category?: string; q?: string; material?: string; ready?: string; sort?: string }
type Choices = Omit<Filters, "q">

export const READY = [["3", "3 days or less"], ["7", "A week or less"]] as const
export const SORTS = [["", "Our order"], ["soonest", "Ready soonest"], ["price", "Lowest price"], ["rating", "Best rated"]] as const

export const materialsOf = (items: Item[]) => [...new Set(items.flatMap((i) => i.material ?? []))].sort()

export function filterItems(items: Item[], f: Choices): Item[] {
  const found = items.filter((i) => (!f.category || i.categories.some((c) => c.handle === f.category))
      && (!f.material || i.material === f.material)
      && (!Number(f.ready) || i.lead_time_days <= Number(f.ready)))
  return sortHits(found.map((item) => ({ item, price: null })), f.sort).map((h) => h.item)
}

/** Keeps the order it is given unless the buyer picks another. */
export function sortHits(found: Hit<Item>[], sort?: string): Hit<Item>[] {
  const by: Record<string, (a: Hit<Item>, b: Hit<Item>) => number> = {
    soonest: (a, b) => a.item.lead_time_days - b.item.lead_time_days,
    price: (a, b) => (a.price ?? fromPrice(a.item.pricing)) - (b.price ?? fromPrice(b.item.pricing)),
    rating: (a, b) => (b.item.rating?.average ?? 0) - (a.item.rating?.average ?? 0),
  }
  return sort && by[sort] ? found.toSorted(by[sort]) : found
}
