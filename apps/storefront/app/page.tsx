import Link from "next/link"
import { Drawing } from "@/components/drawing"
import { ItemCard } from "@/components/item-card"
import { categoriesOf } from "@/lib/categories"
import { getItems } from "@/lib/server"

export default async function Home() {
  const items = await getItems()
  return (
    <div className="stack-lg">
      <section className="hero">
        <div className="hero-text">
          <h1>Metalwork made to your size, in Eldoret</h1>
          <p>Enter your width and height and see the price. We call to confirm, a checked workshop makes it, and you pay when you get it.</p>
          <div className="row">
            <Link href="/items" className="btn">See items and prices</Link>
            <Link href="/quote" className="btn plain">Get quotes for a custom job</Link>
          </div>
        </div>
        <div className="hero-art"><Drawing category="gates" width={3600} height={2100} dimensions label="Drawing of a double gate, 3600 by 2100 millimetres" /></div>
      </section>

      {items.length > 0 && <section className="stack">
        <h2>What do you need?</h2>
        <nav aria-label="Categories" className="cats">
          {categoriesOf(items).map((c) => <Link key={c.handle} href={`/items?category=${c.handle}`}>{c.name}</Link>)}
        </nav>
        <div className="grid">{items.slice(0, 8).map((i) => <ItemCard key={i.offer_id} item={i} />)}</div>
        <div><Link href="/items" className="btn plain">See all items</Link></div>
      </section>}

      <section className="split">
        <div className="stack">
          <h2>Something that isn't in the shop?</h2>
          <p>Describe the job and add photos. Up to five workshops send you a price, and you choose one.</p>
          <div><Link href="/quote" className="btn">Ask for quotes</Link></div>
        </div>
        <div className="stack">
          <h2>How paying works</h2>
          <ul className="rows panel">
            <li><strong>Collecting it:</strong> pay at the workshop.</li>
            <li><strong>Delivered around Eldoret:</strong> pay the rider in cash or by M-Pesa till.</li>
            <li><strong>Sent to another town:</strong> pay in full before it goes to the courier.</li>
            <li><strong>Custom jobs:</strong> pay a deposit before cutting starts, then the rest at the end.</li>
          </ul>
        </div>
      </section>
    </div>
  )
}
