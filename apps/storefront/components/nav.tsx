"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useBasket } from "@/lib/client"

const LINKS = [["/items", "Shop"], ["/quote", "Get a quote"], ["/orders", "My orders"]] as const

const current = (path: string, href: string) =>
  path === href || path.startsWith(`${href}/`) || (href === "/orders" && path.startsWith("/quotes")) ? "page" : undefined

function BasketLink({ path }: { path: string }) {
  const count = useBasket().reduce((n, l) => n + l.quantity, 0)
  return <Link href="/basket" aria-current={current(path, "/basket")}>Basket{count > 0 && <span className="count">{count}</span>}</Link>
}

export function TopNav() {
  const path = usePathname()
  return (
    <nav aria-label="Main" className="links">
      {LINKS.map(([href, name]) => <Link key={href} href={href} aria-current={current(path, href)}>{name}</Link>)}
      <Link href="/workshops" aria-current={current(path, "/workshops")}>Workshops</Link>
      <BasketLink path={path} />
    </nav>
  )
}

export function BottomNav() {
  const path = usePathname()
  return (
    <nav aria-label="Quick links" className="tabs">
      {LINKS.map(([href, name]) => <Link key={href} href={href} aria-current={current(path, href)}>{name}</Link>)}
      <BasketLink path={path} />
    </nav>
  )
}
