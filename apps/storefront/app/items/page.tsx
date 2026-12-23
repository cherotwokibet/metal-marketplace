import type { Metadata } from "next"
import Link from "next/link"
import { ItemCard } from "@/components/item-card"
import { categoriesOf } from "@/lib/categories"
import { getItems } from "@/lib/server"

export const metadata: Metadata = { title: "Items and prices" }

export default async function Items({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const { category, q = "" } = await searchParams
  const items = await getItems()
  const categories = categoriesOf(items)
  const chosen = categories.find((c) => c.handle === category)
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean)
  const shown = items.filter((i) => {
    const text = [i.title, i.description, i.material, i.workshop.name, ...i.categories.map((c) => c.name)].join(" ").toLowerCase()
    return (!chosen || i.categories.some((c) => c.handle === chosen.handle)) && words.every((w) => text.includes(w))
  })
  return (
    <div className="stack">
      <h1>{chosen?.name ?? "Items and prices"}</h1>
      <form role="search" className="row" action="/items">
        <label htmlFor="q" className="sr">Search items</label>
        <input id="q" name="q" type="search" placeholder="Search, for example black grill" defaultValue={q} style={{ flex: "1 1 14rem", width: "auto" }} />
        {chosen && <input type="hidden" name="category" value={chosen.handle} />}
        <button className="btn">Search</button>
      </form>
      <nav aria-label="Categories" className="cats">
        <Link href="/items" aria-current={!chosen ? "page" : undefined}>All</Link>
        {categories.map((c) => (
          <Link key={c.handle} href={`/items?category=${c.handle}`} aria-current={chosen?.handle === c.handle ? "page" : undefined}>{c.name}</Link>
        ))}
      </nav>
      {shown.length ? (
        <div className="grid">{shown.map((i) => <ItemCard key={i.offer_id} item={i} />)}</div>
      ) : (
        <div className="panel stack">
          <p>Nothing in the shop matches that. A workshop can still make it for you.</p>
          <div><Link href="/quote" className="btn">Ask for quotes</Link></div>
        </div>
      )}
    </div>
  )
}
