import { PinLink } from "@acme/map-pin"
import { spotOf } from "@acme/map-pin/place"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Conversation } from "@/components/conversation"
import { JobSheet } from "@/components/job-sheet"
import { Media } from "@/components/media"
import { OrderActions } from "@/components/order-actions"
import { SignIn } from "@/components/sign-in"
import { SiteWork } from "@/components/site-work"
import { dayTime, day, kes, paymentMethod, statusText } from "@/lib/format"
import { getMine, isSignedIn } from "@/lib/server"
import type { Order, Status } from "@/lib/types"

export const metadata: Metadata = { title: "Your order" }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params
  if (!(await isSignedIn())) return <div className="narrow"><SignIn why="Sign in with the number you ordered with to see this order." /></div>
  const data = await getMine<{ order: Order }>(`orders/${encodeURIComponent(id)}`)
  if (!data) notFound()
  const o = data.order
  const contact = o.workshop_contact
  const path: Status[] = ["placed", "confirmed", "preparing", o.method === "pickup" ? "ready_for_pickup" : "out_for_delivery", "completed"]
  const stopped = o.status === "cancelled" || o.status === "delivery_failed"
  const reached = (s: Status) => o.events.filter((e) => e.to_status === s).at(-1)

  return (
    <div className="stack">
      <div className="stack-sm">
        <h1>Order #{o.display_no}</h1>
        <p className="muted">{o.workshop?.name}, ordered {day(o.created_at)}</p>
      </div>
      {(await searchParams).new && o.status === "placed" && <p role="status" className="notice good">We have your order. We'll call you shortly to check the sizes and confirm it.</p>}

      <div className="split">
        <div className="stack">
          {o.code && (
            <section className="ticket">
              <h2>{o.method === "pickup" ? "Your collection code" : "Your delivery code"}</h2>
              <p className="code">{o.code}</p>
              <p>{o.method === "pickup" ? "Show it at the workshop when you collect." : "Give it to the rider only when you have the item."}</p>
              {o.rider_name && <p>Rider: <strong>{o.rider_name}</strong>{o.rider_phone && <>, <a href={`tel:${o.rider_phone}`} style={{ color: "inherit" }}>{o.rider_phone}</a></>}</p>}
            </section>
          )}
          {o.agreement === "waiting" && <JobSheet order={o} />}
          <section className="panel stack">
            <h2>{statusText[o.status]}</h2>
            {o.status === "cancelled" && o.cancel_reason && <p>{o.cancel_reason}</p>}
            {o.status === "delivery_failed" && <p>The rider couldn't hand it over. We'll call you to arrange another try.</p>}
            {!stopped && (
              <ol className="steps">
                {path.map((s) => {
                  const at = reached(s)
                  return (
                    <li key={s} className={at ? "done" : ""}>
                      <strong style={{ fontWeight: at ? 600 : 400 }}>{s === "placed" ? "Order placed" : statusText[s]}</strong>
                      {at && <span className="muted small"> {dayTime(at.created_at)}</span>}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
          {o.agreement !== "waiting" && <JobSheet order={o} />}
          {o.milestones.length > 0 && (
            <section className="panel stack">
              <h2>Progress on your job</h2>
              <ul className="rows">
                {o.milestones.map((m) => (
                  <li key={m.id} className="stack-sm">
                    <div className="between"><h3>{m.name}</h3><span className={`tag ${m.done_at ? "good" : ""}`}>{m.done_at ? "Done" : "Not yet"}</span></div>
                    {m.amount > 0 && <span className="muted num">{kes(m.amount)} due at this step</span>}
                    {m.note && <p>{m.note}</p>}
                    <Media files={m.photos} alt={`${m.name} photo`} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <SiteWork order={o} />
          <Conversation order={o} />
          <OrderActions order={o} />
        </div>

        <div className="stack">
          <section className="panel stack">
            <h2>What you ordered</h2>
            <ul className="stack-sm num">
              {o.items.map((i) => (
                <li key={i.id} className="stack-sm">
                  <span className="between"><span>{i.quantity} × {i.title}{i.subtitle && <span className="muted">, {i.subtitle}</span>}</span><span>{kes(i.unit_price * i.quantity)}</span></span>
                  {i.metadata?.design_note && <p className="lines muted">{i.metadata.design_note}</p>}
                  <Media files={i.metadata?.design_files} alt={`Your design for ${i.title}`} />
                </li>
              ))}
              {o.method !== "pickup" && <li className="between"><span>Delivery{o.zone_name && `, ${o.zone_name}`}</span><span>{o.delivery_fee_pending ? "Agreed on the call" : kes(o.delivery_fee)}</span></li>}
              <li className="between"><strong>Total</strong><strong>{kes(o.total)}</strong></li>
              {o.payments.map((p) => <li key={p.id} className="between muted"><span>Paid {day(p.received_at)}, {paymentMethod[p.method] ?? p.method}</span><span>{kes(p.amount)}</span></li>)}
            </ul>
            {o.status !== "cancelled" && (
              <div className="between"><strong>{o.due > 0 ? "Left to pay" : "Paid in full"}</strong>{o.due > 0 && <span className="total">{kes(o.due)}</span>}</div>
            )}
            {o.status === "confirmed" && ["none", "agreed"].includes(o.agreement) && o.deposit_required > o.paid && (
              <p className="notice">Pay a deposit of <strong>{kes(o.deposit_required - o.paid)}</strong> so the workshop can start.</p>
            )}
          </section>
          {contact && o.status !== "placed" && o.status !== "cancelled" && (
            <section className="panel stack-sm">
              <h2>{o.workshop?.name}</h2>
              {contact.address && <p>{contact.address}</p>}
              {contact.opening_hours && <p className="muted">{contact.opening_hours}</p>}
              {contact.phone && <p>Phone: <a href={`tel:${contact.phone}`}>{contact.phone}</a></p>}
              {contact.till_number && o.due > 0 && <p>M-Pesa till: <strong className="num">{contact.till_number}</strong></p>}
              {spotOf(contact) && <p><PinLink spot={spotOf(contact)} /></p>}
            </section>
          )}
          {o.site_address && <section className="panel stack-sm"><h2>{o.method === "pickup" ? "Your place" : "Delivering to"}</h2><p>{o.site_address}</p>{spotOf(o) && <p><PinLink spot={spotOf(o)}>See the pin you gave</PinLink></p>}</section>}
          {o.warranty_until && <p className="muted">Workmanship is covered until {day(o.warranty_until)}.</p>}
        </div>
      </div>
    </div>
  )
}
