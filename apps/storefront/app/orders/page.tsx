import type { Metadata } from "next"
import Link from "next/link"
import { SignIn } from "@/components/sign-in"
import { SignOut } from "@/components/sign-out"
import { OrderTabs } from "@/components/tabs"
import { day, kes, statusText } from "@/lib/format"
import { getMine } from "@/lib/server"
import type { OrderRow } from "@/lib/types"

export const metadata: Metadata = { title: "My orders" }

export default async function Orders({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const data = await getMine<{ orders: OrderRow[] }>("orders")
  if (!data) return <div className="stack narrow"><h1>My orders</h1><SignIn why="See your orders, collection codes and progress photos." /></div>
  const placed = (await searchParams).new
  return (
    <div className="stack narrow">
      <h1>My orders</h1>
      <OrderTabs on="orders" />
      {placed && <p role="status" className="notice good">We have your orders. We'll call you shortly to confirm them.</p>}
      {data.orders.length ? (
        <ul className="panel rows">
          {data.orders.map((o) => (
            <li key={o.order_id}>
              <Link href={`/orders/${o.order_id}`} className="fill stack-sm">
                <div className="between"><h3>Order #{o.display_no}</h3>{o.agreement === "waiting" && ["confirmed", "preparing"].includes(o.status) ? <span className="tag live">Check the job sheet</span> : <span className={`tag ${["ready_for_pickup", "out_for_delivery"].includes(o.status) ? "live" : o.status === "completed" ? "good" : ""}`}>{statusText[o.status]}</span>}</div>
                <div className="between muted num"><span>{o.workshop?.name}, {day(o.created_at)}</span><span>{kes(o.total)}</span></div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel stack"><p>You haven't ordered anything yet.</p><div><Link href="/items" className="btn">See items and prices</Link></div></div>
      )}
      <div><SignOut /></div>
    </div>
  )
}
