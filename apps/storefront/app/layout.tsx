import "@fontsource-variable/archivo/wdth.css"
import "./globals.css"
import type { Metadata, Viewport } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { ChatButton } from "@/components/chat-button"
import { Icon } from "@/components/icons"
import { BottomNav, CategoryBar, HeaderLinks } from "@/components/nav"
import { ServiceWorker } from "@/components/service-worker"
import { categoriesOf } from "@/lib/categories"
import { getItems } from "@/lib/server"
import { site, whatsappLink } from "@/lib/site"

// Prices and workshops change through the day, so pages are made when asked for. The data itself is cached for a minute.
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: windows, gates and grills made in Eldoret`, template: `%s | ${site.name}` },
  description: "Order steel windows, doors, gates, grills and curtain rods from checked workshops in Eldoret. Pay when you get them.",
  ...(site.demo ? { robots: { index: false } } : {}),
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
}
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 }

export default async function Layout({ children }: { children: ReactNode }) {
  // The header must still show when the backend is down, so the error page has a way out.
  const categories = categoriesOf(await getItems().catch(() => []))
  return (
    <html lang="en">
      <body id="top">
        <a href="#main" className="skip">Skip to content</a>
        <div className="strip">
          <div className="wrap">
            {site.demo
              ? <p><strong>Demo.</strong> Workshops, prices and pictures are samples, and nothing you order is made. Don't enter real details.</p>
              : <span><Icon name="shield" size={16} />We call you first. You pay when you get it.</span>}
            {site.phone && <a href={`tel:${site.phone.replace(/\s/g, "")}`}><Icon name="phone" size={16} />{site.phone}</a>}
          </div>
        </div>
        <header className="top">
          <div className="wrap">
            <Link href="/" className="brand"><img src="/icon.svg" alt="" width={40} height={40} />{site.name}</Link>
            <form role="search" action="/items" className="search">
              <label htmlFor="q" className="sr">Search the shop</label>
              <input id="q" name="q" type="search" placeholder="Search gates, grills, railings…" />
              <button aria-label="Search"><Icon name="search" /></button>
            </form>
            <HeaderLinks />
          </div>
        </header>
        <CategoryBar categories={categories} />
        <main id="main" className="wrap">
          {children}
        </main>
        <footer className="foot">
          <div className="wrap foot-grid">
            <div className="stack-sm">
              <p className="brand"><img src="/icon.svg" alt="" width={40} height={40} />{site.name}</p>
              <p>Windows, doors, gates and other metalwork, made to order by workshops we have checked in Eldoret.</p>
            </div>
            <nav aria-label="Shop">
              <h2>Shop</h2>
              <ul>{categories.map((c) => <li key={c.handle}><Link href={`/items?category=${c.handle}`}>{c.name}</Link></li>)}</ul>
            </nav>
            <nav aria-label="Your orders">
              <h2>Your orders</h2>
              <ul><li><Link href="/orders">My orders</Link></li><li><Link href="/quotes">My quote requests</Link></li><li><Link href="/saved">Saved items</Link></li><li><Link href="/refunds">Problems and refunds</Link></li></ul>
            </nav>
            <nav aria-label="About us">
              <h2>{site.phone ? "Get in touch" : "About us"}</h2>
              <ul>
                {site.phone && <li><a href={`tel:${site.phone.replace(/\s/g, "")}`}><Icon name="phone" size={18} />{site.phone}</a></li>}
                {site.whatsapp && <li><a href={whatsappLink(`Hello ${site.name}`)}><Icon name="chat" size={18} />WhatsApp</a></li>}
                <li><Link href="/workshops">Our workshops</Link></li><li><Link href="/quote">Custom jobs</Link></li>
              </ul>
            </nav>
          </div>
          <div className="wrap foot-end">
            <span>{site.name}, Eldoret</span><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
            <a href="#top" className="to-top">Back to top<Icon name="up" size={18} /></a>
          </div>
        </footer>
        <ChatButton />
        <BottomNav />
        <ServiceWorker />
      </body>
    </html>
  )
}
