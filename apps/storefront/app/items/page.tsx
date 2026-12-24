import type { Metadata } from "next"
import Link from "next/link"
import { Icon, kindIcon } from "@/components/icons"
import { FilterForm } from "@/components/filter-form"
import { ItemCard } from "@/components/item-card"
import { categoriesOf } from "@/lib/categories"
import { filterItems, type Filters, materialsOf } from "@/lib/filters"
import { shortName } from "@/lib/samples"
import { getItems } from "@/lib/server"

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const read = async (searchParams: Props["searchParams"]): Promise<Filters> => {
  const p = await searchParams
  const one = (k: string) => { const v = p[k]; return (Array.isArray(v) ? v[0] : v)?.trim() || undefined }
  return { category: one("category"), q: one("q"), material: one("material"), ready: one("ready"), sort: one("sort") }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = await read(searchParams)
  return { title: categoriesOf(await getItems()).find((c) => c.handle === f.category)?.name ?? "Items and prices" }
}

export default async function Items({ searchParams }: Props) {
  const f = await read(searchParams)
  const items = await getItems()
  const categories = categoriesOf(items)
  const chosen = categories.find((c) => c.handle === f.category)
  const shown = filterItems(items, { ...f, category: chosen?.handle })
  const heading = f.q ? `Results for “${f.q}”` : chosen?.name ?? "Items and prices"
  return (
    <div className="stack">
      <div className="page-head">
        <h1>{heading}</h1>
        <p className="muted" role="status">{shown.length} {shown.length === 1 ? "item" : "items"} from checked workshops</p>
      </div>
      <nav aria-label="Kinds" className="picks">
        <Link href="/items" aria-current={!chosen && !f.q ? "page" : undefined}><Icon name="shop" />All</Link>
        {categories.map((c) => <Link key={c.handle} href={`/items?category=${c.handle}`} aria-current={c === chosen ? "page" : undefined}><Icon name={kindIcon(c.handle)} />{shortName(c)}</Link>)}
      </nav>
      <div className="listing">
        <FilterForm key={JSON.stringify(f)} filters={{ ...f, category: chosen?.handle }} materials={materialsOf(items)} />
        {shown.length ? (
          <div className="grid">{shown.map((i) => <ItemCard key={i.offer_id} item={i} />)}</div>
        ) : (
          <div className="panel stack" style={{ alignSelf: "start" }}>
            <h2>Nothing in the shop matches that</h2>
            <p>Try fewer filters, or ask the workshops to make it for you.</p>
            <div className="row"><Link href="/quote" className="btn">Ask for quotes</Link><Link href="/items" className="btn plain">Clear the filters</Link></div>
          </div>
        )}
      </div>
    </div>
  )
}
