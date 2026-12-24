import Link from "next/link"
import { Drawing } from "@/components/drawing"
import { Icon, type IconName } from "@/components/icons"
import { ItemCard } from "@/components/item-card"
import { ItemRow } from "@/components/item-row"
import { JobTiles } from "@/components/job-tiles"
import { SearchBox } from "@/components/search-box"
import { WorkshopCard } from "@/components/workshop-card"
import { categoriesOf } from "@/lib/categories"
import { filterItems } from "@/lib/filters"
import { fromPrice, kes } from "@/lib/format"
import { search } from "@/lib/search"
import { getItems, getWorkshops } from "@/lib/server"

const STEPS: [IconName, string, string][] = [
  ["search", "Find your item", "Search by name, size or budget. Open it to see the price at your size."],
  ["phone", "We call you", "We check the size, the finish and where it's going. Nothing is cut before that."],
  ["steel", "The workshop makes it", "Follow each step on your order page."],
  ["wallet", "Get it, then pay", "Collect it or have it delivered. Your code proves it reached you."],
]
const PAYING: [IconName, string, string][] = [
  ["shop", "You collect it", "Pay at the workshop."],
  ["truck", "Delivered around Eldoret", "Pay the rider in cash or by M-Pesa till."],
  ["orders", "Sent to another town", "Pay in full before it goes to the courier."],
  ["quote", "Custom jobs", "Pay a deposit before cutting starts, then the rest at the end."],
]
/** Each shows something different the search can read. One that finds nothing in the shop is left out. */
const EXAMPLES = ["Window grill 4 x 4 ft", "Gate under 60,000", "Curtain rod 3 m", "Madirisha"]
/** Gates sell the shop best, so they take the big tile. */
const LEAD = "gates"

export default async function Home() {
  const [items, workshops] = await Promise.all([getItems(), getWorkshops()])
  const soon = filterItems(items, { sort: "soonest" }).slice(0, 8)
  const sized = items.filter((i) => i.pricing.mode !== "fixed").slice(0, 8)
  const examples = EXAMPLES.filter((q) => { const r = search(items, q); return r.items.length > 0 && !r.closest })
  const kinds = categoriesOf(items).sort((a, b) => Number(b.handle === LEAD) - Number(a.handle === LEAD)).map((c) => {
    const own = items.filter((i) => i.categories.some((x) => x.handle === c.handle))
    return { ...c, picture: own.find((i) => i.thumbnail)?.thumbnail, from: Math.min(...own.map((i) => fromPrice(i.pricing))) }
  })
  const lead = kinds.find((k) => k.handle === LEAD)
  return (
    <div className="stack-xl">
      <section className="hero">
        <div className="hero-art">
          <picture>
            <source media="(max-width: 47.99rem)" srcSet="/samples/hero-small.jpg" width={1104} height={704} />
            <img src="/samples/hero.jpg" alt="" width={1920} height={1080} fetchPriority="high" />
          </picture>
          {lead && <Link href={`/items?category=${lead.handle}`} className="hero-tag">{lead.name} from <strong className="num">{kes(lead.from)}</strong><Icon name="right" size={18} /></Link>}
          <span className="sample">Sample picture</span>
        </div>
        <div className="wrap hero-text">
          <h1>What do you need made?</h1>
          <p><span className="more-words">Search gates, windows, grills and more. </span>Checked workshops in Eldoret make it to your size.</p>
          <div className="stack-sm">
            <SearchBox id="home-q" big />
            {examples.length > 0 && <ul className="examples" aria-label="Searches to try">{examples.map((q) => <li key={q}><Link href={`/items?q=${encodeURIComponent(q)}`}>{q}</Link></li>)}</ul>}
          </div>
          <ul className="promises">
            <li><Icon name="shield" size={20} />Checked workshops</li><li><Icon name="phone" size={20} />We call before cutting</li><li><Icon name="wallet" size={20} />Pay on delivery</li>
          </ul>
        </div>
      </section>

      {items.length > 0 && <>
        <section className="stack">
          <h2>Shop by kind</h2>
          <ul className="kinds">
            {kinds.map((c) => (
              <li key={c.handle}><Link href={`/items?category=${c.handle}`} className="tile">
                {c.picture ? <img src={c.picture} alt="" loading="lazy" width={800} height={600} /> : <span className="tile-drawing"><Drawing category={c.handle} /></span>}
                <span className="tile-text"><strong>{c.name}</strong><span className="num">From {kes(c.from)}</span></span>
              </Link></li>
            ))}
            <li className="kind-custom"><Link href="/quote"><strong>Something else?</strong><span>Describe it once and get prices from up to five workshops.</span><span className="more">Ask for quotes<Icon name="right" size={18} /></span></Link></li>
          </ul>
        </section>
        <ItemRow title="Ready soonest" note="Standard sizes and quick jobs" more="/items?sort=soonest">{soon.map((i) => <li key={i.offer_id}><ItemCard item={i} /></li>)}</ItemRow>
      </>}

      <section className="band dark">
        <div className="wrap stack">
          <div className="section-head"><div><h2>Bigger jobs, priced for you</h2><p>Send one description. Up to five workshops reply with a price, and you choose one.</p></div><Link href="/quote" className="btn light">Describe your job</Link></div>
          <JobTiles />
        </div>
      </section>

      {sized.length > 0 && <ItemRow title="Made to your size" note="Type a width and height, and see the price" more="/items">{sized.map((i) => <li key={i.offer_id}><ItemCard item={i} /></li>)}</ItemRow>}

      <section className="stack">
        <h2>How it works</h2>
        <ol className="how">{STEPS.map(([icon, title, text]) => <li key={title}><span className="round"><Icon name={icon} size={26} /></span><h3>{title}</h3><p className="muted">{text}</p></li>)}</ol>
      </section>

      {workshops.length > 0 && <section className="stack">
        <div className="section-head"><div><h2>Who makes it</h2><p className="muted">We check each owner's ID and visit the workshop before it can sell here.</p></div><Link href="/workshops" className="more">All workshops<Icon name="right" size={18} /></Link></div>
        <ul className="shops">{workshops.slice(0, 3).map((w) => <li key={w.id}><WorkshopCard workshop={w} items={items.filter((i) => i.workshop.id === w.id)} /></li>)}</ul>
      </section>}

      <section className="band soft" id="paying">
        <div className="wrap stack">
          <h2>Paying and delivery</h2>
          <ul className="pay">{PAYING.map(([icon, title, text]) => <li key={title}><Icon name={icon} size={28} /><h3>{title}</h3><p className="muted">{text}</p></li>)}</ul>
        </div>
      </section>
    </div>
  )
}
