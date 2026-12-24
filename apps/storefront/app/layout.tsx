import "@fontsource/barlow/400.css"
import "@fontsource/barlow/500.css"
import "@fontsource/barlow/600.css"
import "@fontsource/barlow/700.css"
import "@fontsource/barlow-semi-condensed/600.css"
import "@fontsource/barlow-semi-condensed/700.css"
import "./globals.css"
import type { Metadata, Viewport } from "next"
import Link from "next/link"
import type { ReactNode } from "react"
import { BottomNav, TopNav } from "@/components/nav"
import { ServiceWorker } from "@/components/service-worker"
import { site } from "@/lib/site"

// Prices and workshops change through the day, so pages are made when asked for. The data itself is cached for a minute.
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}: windows, gates and grills made in Eldoret`, template: `%s | ${site.name}` },
  description: "Order steel windows, doors, gates, grills and curtain rods from checked workshops in Eldoret. Pay when you get them.",
  ...(site.demo ? { robots: { index: false } } : {}),
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
}
export const viewport: Viewport = { themeColor: "#18222a", width: "device-width", initialScale: 1 }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <header className="top">
          <div className="wrap"><Link href="/" className="brand">{site.name}</Link><TopNav /></div>
        </header>
        <main id="main" className="wrap">
          {site.demo && <p className="notice"><strong>Demo.</strong> The workshops, prices and photos are samples, and nothing you order is made. Don't enter real details.</p>}
          {children}
        </main>
        <footer className="foot">
          <div className="wrap stack-sm">
            {site.phone && <p>Call us: <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a></p>}
            <div className="row">
              <Link href="/workshops">Workshops</Link><Link href="/refunds">Problems and refunds</Link>
              <Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link>
            </div>
          </div>
        </footer>
        <BottomNav />
        <ServiceWorker />
      </body>
    </html>
  )
}
