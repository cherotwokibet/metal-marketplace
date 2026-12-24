"use client"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { useBasket, useSaved } from "@/lib/client"
import { Icon } from "./icons"

const under = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`))
const current = (path: string, href: string) => (under(path, href) || (href === "/orders" && under(path, "/quotes")) ? "page" : undefined)
const useCount = () => useBasket().reduce((n, l) => n + l.quantity, 0)

export function HeaderLinks() {
  const path = usePathname()
  const count = useCount()
  const saved = useSaved().length
  return (
    <nav aria-label="Your shop" className="links">
      <Link href="/saved" className="wide-only" aria-current={current(path, "/saved")}><Icon name="heart" />Saved{saved > 0 && <span className="num"> ({saved})</span>}</Link>
      <Link href="/orders" className="wide-only" aria-current={current(path, "/orders")}><Icon name="orders" />My orders</Link>
      <Link href="/basket" className="basket-link" aria-current={current(path, "/basket")}><Icon name="basket" />Basket<span className="count">{count}</span></Link>
    </nav>
  )
}

type Category = { handle: string; name: string }

function Categories({ categories, on }: { categories: Category[]; on?: string | null }) {
  const path = usePathname()
  return (
    <nav aria-label="Categories" className="catbar">
      <div className="wrap">
        <Link href="/items" aria-current={path === "/items" && !on ? "page" : undefined}>All items</Link>
        {categories.map((c) => <Link key={c.handle} href={`/items?category=${c.handle}`} aria-current={on === c.handle ? "page" : undefined}>{c.name}</Link>)}
        <Link href="/quote" className="custom" aria-current={current(path, "/quote")}>Custom jobs</Link>
        <Link href="/workshops" aria-current={current(path, "/workshops")}>Workshops</Link>
      </div>
    </nav>
  )
}
const Chosen = (p: { categories: Category[] }) => {
  const path = usePathname()
  const category = useSearchParams().get("category")
  return <Categories {...p} on={path === "/items" ? category : null} />
}
export const CategoryBar = (p: { categories: Category[] }) => <Suspense fallback={<Categories {...p} />}><Chosen {...p} /></Suspense>

const TABS = [["/", "Home", "home"], ["/items", "Shop", "shop"], ["/quote", "Quotes", "quote"], ["/orders", "Orders", "orders"], ["/basket", "Basket", "basket"]] as const

export function BottomNav() {
  const path = usePathname()
  const count = useCount()
  return (
    <nav aria-label="Quick links" className="tabs">
      {TABS.map(([href, name, icon]) => (
        <Link key={href} href={href} aria-current={current(path, href)}>
          <span className="tab-icon"><Icon name={icon} />{href === "/basket" && count > 0 && <span className="count">{count}</span>}</span>{name}
        </Link>
      ))}
    </nav>
  )
}
