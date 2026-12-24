import type { Item } from "./types"

/** Only categories with something for sale, in the order they first appear. */
export function categoriesOf(items: Pick<Item, "categories">[]) {
  const found = new Map<string, string>()
  for (const i of items) for (const c of i.categories) found.set(c.handle, c.name)
  return [...found].map(([handle, name]) => ({ handle, name }))
}
