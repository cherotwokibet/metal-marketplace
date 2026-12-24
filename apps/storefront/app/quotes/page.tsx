import type { Metadata } from "next"
import Link from "next/link"
import { SignIn } from "@/components/sign-in"
import { OrderTabs } from "@/components/tabs"
import { day } from "@/lib/format"
import { getMine } from "@/lib/server"
import type { QuoteRequest } from "@/lib/types"

export const metadata: Metadata = { title: "My quote requests" }

const label = (r: QuoteRequest) =>
  r.status === "accepted" ? "Accepted" : r.status === "cancelled" ? "Cancelled" : r.quote_count ? `${r.quote_count} ${r.quote_count === 1 ? "quote" : "quotes"}` : "Waiting for quotes"

export default async function Quotes() {
  const data = await getMine<{ requests: QuoteRequest[] }>("quote-requests")
  if (!data) return <div className="stack narrow"><h1>My quote requests</h1><SignIn why="See the quotes workshops have sent you." /></div>
  return (
    <div className="stack narrow">
      <h1>My quote requests</h1>
      <OrderTabs on="quotes" />
      {data.requests.length > 0 && (
        <ul className="panel rows">
          {data.requests.map((r) => (
            <li key={r.id}>
              <Link href={`/quotes/${r.id}`} className="fill stack-sm">
                <div className="between"><h3>{r.item_type}</h3><span className={`tag ${r.status === "open" && r.quote_count ? "live" : ""}`}>{label(r)}</span></div>
                <span className="muted">Sent {day(r.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!data.requests.length && <p>You haven't asked for a quote yet.</p>}
      <div><Link href="/quote" className="btn">Ask for quotes</Link></div>
    </div>
  )
}
