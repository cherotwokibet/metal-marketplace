import Link from "next/link"

export const OrderTabs = ({ on }: { on: "orders" | "quotes" }) => (
  <nav aria-label="Orders and quotes" className="cats">
    <Link href="/orders" aria-current={on === "orders" ? "page" : undefined}>Orders</Link>
    <Link href="/quotes" aria-current={on === "quotes" ? "page" : undefined}>Quote requests</Link>
    <Link href="/saved">Saved items</Link>
  </nav>
)
