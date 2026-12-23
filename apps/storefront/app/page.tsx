import Link from "next/link"
import { Drawing } from "@/components/drawing"
import { ItemCard } from "@/components/item-card"
import { ItemRow } from "@/components/item-row"
import { JobTiles } from "@/components/job-tiles"
import { PriceCheck } from "@/components/price-check"
import { WorkshopCard } from "@/components/workshop-card"
import { categoriesOf } from "@/lib/categories"
import { filterItems } from "@/lib/filters"
import { getItems, getWorkshops } from "@/lib/server"

const STEPS = [
  ["Pick an item and type your size", "You see the price straight away."],
  ["We call you", "We check the size, the finish and where it's going. Nothing is cut before that."],
  ["The workshop makes it", "You can follow each step on your order page."],
  ["Get it, then pay", "Collect it or have it delivered. Your code proves it reached you."],
]

export default async function Home() {
  const [items, workshops] = await Promise.all([getItems(), getWorkshops()])
  const soon = filterItems(items, { sort: "soonest" }).slice(0, 8)
  const sized = items.filter((i) => i.pricing.mode !== "fixed").slice(0, 8)
  const pictureOf = (handle: string) => items.find((i) => i.thumbnail && i.categories.some((c) => c.handle === handle))?.thumbnail
  return (
    <div className="stack-xl">
      <section className="hero">
        <picture>
          <source media="(max-width: 47.99rem)" srcSet="/samples/hero-small.jpg" width={900} height={760} />
          <img src="/samples/hero.jpg" alt="" width={1920} height={1080} fetchPriority="high" />
        </picture>
        <div className="wrap">
          <div className="hero-text">
            <h1>Gates, windows and grills made to your size</h1>
            <p>Made by checked workshops in Eldoret. Pay when you get it.</p>
            {items.length > 0
              ? <PriceCheck items={[...sized, ...items.filter((i) => i.pricing.mode === "fixed")]} />
              : <div><Link href="/quote" className="btn">Get quotes for your job</Link></div>}
          </div>
        </div>
      </section>

      {items.length > 0 && <>
        <section className="stack">
          <h2>Shop by kind</h2>
          <ul className="kinds">
            {categoriesOf(items).map((c) => {
              const picture = pictureOf(c.handle)
              return (
                <li key={c.handle}><Link href={`/items?category=${c.handle}`}>
                  <span className="kind-art">{picture ? <img src={picture} alt="" loading="lazy" width={800} height={600} /> : <Drawing category={c.handle} />}</span>{c.name}
                </Link></li>
              )
            })}
          </ul>
        </section>
        <ItemRow title="Ready soonest" more="/items?sort=soonest">{soon.map((i) => <li key={i.offer_id}><ItemCard item={i} /></li>)}</ItemRow>
        {sized.length > 0 && <ItemRow title="Made to your size" more="/items">{sized.map((i) => <li key={i.offer_id}><ItemCard item={i} /></li>)}</ItemRow>}
      </>}

      <section className="stack">
        <div className="section-head"><h2>Bigger jobs, priced for you</h2><Link href="/quote">Describe your own</Link></div>
        <p>Send one description. Up to five workshops reply with a price, and you choose one.</p>
        <JobTiles />
      </section>

      <section className="how">
        <h2>How it works</h2>
        <ol>{STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </section>

      {workshops.length > 0 && <section className="stack">
        <div className="section-head"><h2>Who makes it</h2><Link href="/workshops">All workshops</Link></div>
        <ul className="shops">{workshops.slice(0, 3).map((w) => <li key={w.id}><WorkshopCard workshop={w} items={items.filter((i) => i.workshop.id === w.id)} /></li>)}</ul>
      </section>}

      <section className="stack">
        <h2>How paying works</h2>
        <dl className="pay">
          <div><dt>You collect it</dt><dd>Pay at the workshop.</dd></div>
          <div><dt>Delivered around Eldoret</dt><dd>Pay the rider in cash or by M-Pesa till.</dd></div>
          <div><dt>Sent to another town</dt><dd>Pay in full before it goes to the courier.</dd></div>
          <div><dt>Custom jobs</dt><dd>Pay a deposit before cutting starts, then the rest at the end.</dd></div>
        </dl>
      </section>
    </div>
  )
}
