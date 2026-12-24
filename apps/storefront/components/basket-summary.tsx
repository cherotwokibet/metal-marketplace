import { kes } from "@/lib/format"
import { SITE_WORK } from "@/lib/site-work"
import type { Draft } from "@/lib/types"

/** One block per workshop, because each workshop's part becomes its own order. */
export function BasketSummary({ drafts, delivery }: { drafts: Draft[]; delivery: boolean }) {
  const total = drafts.reduce((n, d) => n + d.items_total + d.delivery_fee, 0)
  const pending = drafts.some((d) => d.delivery_fee_pending)
  const jobs = drafts.flatMap((d) => d.jobs)
  return (
    <div className="panel stack">
      {drafts.length > 1 && <p className="muted">{drafts.length} workshops are making this, so it becomes {drafts.length} orders.</p>}
      {drafts.map((d) => (
        <section key={d.seller_id} className="stack-sm">
          <h3>{d.workshop_name}</h3>
          <ul className="stack-sm num">
            {d.items.map((i, n) => (
              <li key={n} className="between">
                <span>{i.quantity} × {i.title}{i.subtitle && <span className="muted">, {i.subtitle}</span>}</span><span>{kes(i.unit_price * i.quantity)}</span>
              </li>
            ))}
            {delivery && <li className="between muted"><span>Delivery</span><span>{d.delivery_fee_pending ? "Agreed on the call" : kes(d.delivery_fee)}</span></li>}
          </ul>
        </section>
      ))}
      <div className="between" style={{ borderTop: "1px solid var(--line)", paddingTop: ".8rem" }}>
        <strong>{pending ? "Total before delivery" : "Total"}</strong><span className="total">{kes(total)}</span>
      </div>
      {jobs.length > 0 && (
        <section className="stack-sm">
          <h3>Pay after the work</h3>
          <ul className="stack-sm num">
            {jobs.map((j, n) => <li key={n} className="between"><span>{SITE_WORK[j.kind].name}<span className="muted">, {j.covers}</span></span><span>{j.price === null ? "After a look" : j.price ? kes(j.price) : "Free"}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
