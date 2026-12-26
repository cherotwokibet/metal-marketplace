"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api, type ApiError } from "@/lib/client"
import { day, kes } from "@/lib/format"
import type { QuoteRequest, Zone } from "@/lib/types"
import { noPlace } from "./address-field"
import { Fulfilment, noFulfilment } from "./fulfilment"
import { RatingText } from "./item-card"

export function QuoteCompare({ request, zones }: { request: QuoteRequest; zones: Zone[] }) {
  const router = useRouter()
  const [accepting, setAccepting] = useState("")
  const [fulfilment, setFulfilment] = useState({ ...noFulfilment, site_address: request.site_address, lat: request.lat, lng: request.lng })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const open = request.status === "open"
  const quoted = request.workshops.filter((w) => w.quote)
  const waiting = request.workshops.filter((w) => !w.quote)

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    try { await work() } catch (e) { setError((e as ApiError).message) } finally { setBusy(false) }
  }
  const accept = (id: string, seen_at: string) => run(async () => {
    try {
      const order = await api<{ order_id: string }>(`me/quotes/${id}/accept`, {
        // Work at their place takes the address from the request, so a job they collect sends none.
        fulfilment: fulfilment.method === "pickup" ? { ...fulfilment, ...noPlace } : fulfilment, seen_at,
      })
      router.push(`/orders/${order.order_id}?new=1`)
    } catch (e) {
      // The workshop may have changed the quote, so show it as it is now next to the message.
      router.refresh()
      throw e
    }
  })
  const cancel = () => run(async () => { await api(`me/quote-requests/${request.id}/cancel`, {}); router.refresh() })

  return (
    <div className="stack">
      {!quoted.length && open && <div className="panel stack-sm"><h2>No quotes yet</h2><p>Most workshops reply within a day. We'll text you.</p></div>}
      {[...quoted, ...waiting].map((w) => (
        <section key={w.seller_id} className="panel stack">
          <div className="between" style={{ flexWrap: "wrap" }}>
            <div className="stack-sm"><h2>{w.handle ? <Link href={`/workshops/${w.handle}`}>{w.name}</Link> : w.name}</h2><RatingText rating={w.rating} /></div>
            {w.quote ? <span className="total">{kes(w.quote.total)}</span> : <span className="muted">No quote yet</span>}
          </div>
          {w.quote && (
            <>
              <ul className="stack-sm num">{w.quote.lines.map((l, i) => <li key={i} className="between"><span>{l.label}</span><span>{kes(l.amount)}</span></li>)}</ul>
              <dl className="specs">
                <dt>Deposit</dt><dd className="num">{kes(Math.ceil((w.quote.total * w.quote.deposit_percent) / 100))} ({w.quote.deposit_percent}%)</dd>
                <dt>Time</dt><dd>{w.quote.lead_time_days} {w.quote.lead_time_days === 1 ? "day" : "days"}</dd>
                <dt>Warranty</dt><dd>{w.quote.warranty_days} days</dd>
                <dt>Delivery</dt><dd>{w.quote.includes_delivery ? "Included" : "Not included"}</dd>
                <dt>Valid until</dt><dd>{day(w.quote.valid_until)}</dd>
              </dl>
              {w.quote.notes && <p>{w.quote.notes}</p>}
              {w.quote.status === "accepted" && <p className="tag good" style={{ justifySelf: "start" }}>You accepted this quote</p>}
              {open && w.quote.status === "sent" && (accepting === w.quote.id ? (
                <form className="stack" onSubmit={(e) => { e.preventDefault(); void accept(w.quote!.id, w.quote!.updated_at) }}>
                  <Fulfilment zones={zones} value={fulfilment} onChange={setFulfilment} />
                  <p className="notice">We'll call to confirm the job. Then the workshop writes a job sheet with every detail. Work starts once you agree to it and pay the deposit.</p>
                  {error && <p role="alert" className="error">{error}</p>}
                  <div className="row"><button className="btn" disabled={busy}>Accept this quote</button><button type="button" className="link" onClick={() => setAccepting("")}>Go back</button></div>
                </form>
              ) : <div><button className="btn" onClick={() => { setAccepting(w.quote!.id); setError("") }}>Choose this quote</button></div>)}
            </>
          )}
          <Chat request={request} seller={w} />
        </section>
      ))}
      {open && <div><button className="link" disabled={busy} onClick={cancel}>Cancel this request</button></div>}
      {error && !accepting && <p role="alert" className="error">{error}</p>}
    </div>
  )
}

function Chat({ request, seller }: { request: QuoteRequest; seller: QuoteRequest["workshops"][number] }) {
  const router = useRouter()
  const [body, setBody] = useState("")
  const [error, setError] = useState("")
  const id = `message-${seller.seller_id}`

  async function send() {
    setError("")
    try {
      await api(`me/quote-requests/${request.id}/messages`, { seller_id: seller.seller_id, body })
      setBody("")
      router.refresh()
    } catch (e) { setError((e as ApiError).message) }
  }
  return (
    <div className="stack-sm">
      {seller.messages.length > 0 && (
        <ul className="chat">{seller.messages.map((m) => <li key={m.id} className={m.sender === "buyer" ? "mine" : ""}><span className="sr">{m.sender === "buyer" ? "You: " : `${seller.name}: `}</span>{m.body}</li>)}</ul>
      )}
      {request.status !== "cancelled" && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); void send() }}>
          <label htmlFor={id} className="sr">Message {seller.name}</label>
          <input id={id} required maxLength={2000} placeholder="Ask a question" value={body} onChange={(e) => setBody(e.target.value)} style={{ flex: "1 1 10rem", width: "auto" }} />
          <button className="btn plain">Send</button>
        </form>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  )
}
