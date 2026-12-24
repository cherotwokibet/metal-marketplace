import type { Metadata } from "next"
import Link from "next/link"
import { Icon, kindIcon } from "@/components/icons"
import { FilterForm } from "@/components/filter-form"
import { ItemCard } from "@/components/item-card"
import { categoriesOf } from "@/lib/categories"
import { filterItems, type Filters, materialsOf, sortHits } from "@/lib/filters"
import { shortName } from "@/lib/samples"
import { readAs, search } from "@/lib/search"
import { getItems } from "@/lib/server"

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const read = async (searchParams: Props["searchParams"]): Promise<Filters> => {
  const p = await searchParams
  const one = (k: string) => { const v = p[k]; return (Array.isArray(v) ? v[0] : v)?.trim() || undefined }
  return { category: one("category"), q: one("q"), material: one("material"), ready: one("ready"), sort: one("sort") }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = await read(searchParams)
  if (f.q) return { title: `Search: ${f.q.slice(0, 60)}`, robots: { index: false } }
  return { title: categoriesOf(await getItems()).find((c) => c.handle === f.category)?.name ?? "Items and prices" }
}

export default async function Items({ searchParams }: Props) {
  const f = await read(searchParams)
  const items = await getItems()
  const categories = categoriesOf(items)
  const chosen = categories.find((c) => c.handle === f.category)
  const inFilters = filterItems(items, { category: chosen?.handle, material: f.material, ready: f.ready, sort: f.sort })
  const r = f.q ? search(inFilters, f.q) : null
  const shown = r ? sortHits(r.items, f.sort) : inFilters.map((item) => ({ item, price: null }))
  const howRead = r ? readAs({ ...r, sort: f.sort ? null : r.sort }) : []
  const listed = (words: string[]) => words.map((w) => `“${w}”`).join(" or ")
  const heading = f.q ? `Results for “${f.q}”` : chosen?.name ?? "Items and prices"
  return (
    <div className="stack">
      <div className="page-head">
        <h1>{heading}</h1>
        <p className="muted" role="status">{shown.length} {shown.length === 1 ? "item" : "items"} from checked workshops</p>
      </div>
      {r && (howRead.length > 0 || r.corrected.length > 0) && (
        <ul className="read-as" aria-label="How we read your search">
          {r.corrected.map(([typed, word]) => <li key={typed}>Showing “{word}” for “{typed}”</li>)}
          {howRead.map((text) => <li key={text}>{text}</li>)}
        </ul>
      )}
      {r?.closest && (
        <p className="notice">{r.closest === "words" && r.jobs.length > 0 ? "We make this to order. The items further down are the closest ones in the shop." : r.closest === "limits" ? "Nothing fits all of that. These are the closest items." : r.missing.length ? `Nothing matches ${listed(r.missing)}. These are the closest items.` : "Nothing matches every word. These are the closest items."} <Link href="/quote">Ask for quotes</Link> to have it made your way.</p>
      )}
      {r && (r.jobs.length > 0 || r.pages.length > 0) && (
        <ul className="also">
          {r.jobs.slice(0, 3).map((j) => <li key={j.job}><Link href={`/quote?job=${j.job}`}><img src={`/samples/${j.job}.jpg`} alt="" width={800} height={600} /><span><strong>{j.name}</strong><span className="muted">Made to order. Get prices from workshops.</span></span><Icon name="right" size={20} /></Link></li>)}
          {r.pages.map((p) => <li key={p.href}><Link href={p.href}><span className="round"><Icon name="right" /></span><span><strong>{p.name}</strong><span className="muted">{p.note}</span></span><Icon name="right" size={20} /></Link></li>)}
        </ul>
      )}
      {/* A search has already said what it wants, so its results come first. */}
      {!f.q && <nav aria-label="Kinds" className="picks">
        <Link href="/items" aria-current={!chosen ? "page" : undefined}><Icon name="shop" />All</Link>
        {categories.map((c) => <Link key={c.handle} href={`/items?category=${c.handle}`} aria-current={c === chosen ? "page" : undefined}><Icon name={kindIcon(c.handle)} />{shortName(c)}</Link>)}
      </nav>}
      <div className="listing">
        <FilterForm key={JSON.stringify(f)} filters={{ ...f, category: chosen?.handle }} materials={materialsOf(items)} />
        {shown.length ? (
          <div className="grid">{shown.map(({ item, price }) => <ItemCard key={item.offer_id} item={item} size={r?.size} price={price} />)}</div>
        ) : (
          <div className="panel stack" style={{ alignSelf: "start" }}>
            <h2>{r?.jobs.length ? "This one is made to order" : r?.pages.length ? "Looking for something to buy?" : "Nothing in the shop matches that"}</h2>
            <p>{r ? "Try a simpler word, such as gate or window. Or describe the job, and up to five workshops will send you a price." : "Try fewer filters, or ask the workshops to make it for you."}</p>
            <div className="row"><Link href="/quote" className="btn">Ask for quotes</Link><Link href="/items" className="btn plain">See all items</Link></div>
          </div>
        )}
      </div>
    </div>
  )
}
