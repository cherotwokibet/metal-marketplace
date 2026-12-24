"use client"
import { kes } from "@/lib/format"
import { SITE_WORK } from "@/lib/site-work"
import type { BasketLine, OfferedService, OrderKind } from "@/lib/types"

type Props = {
  lines: { key: string; line: BasketLine; offered: OfferedService[] }[]
  chosen: Record<string, OrderKind[]>
  onChange: (key: string, kinds: OrderKind[]) => void
  /** Asked for here when the buyer collects, because then the form has no address yet. */
  address: { value: string; onChange: (v: string) => void } | null
}

/** Installation and other work at the buyer's place, for the items whose workshop does it. */
export function ServiceFields({ lines, chosen, onChange, address }: Props) {
  const able = lines.filter((l) => l.offered.length)
  if (!able.length) return null
  const any = able.some((l) => chosen[l.key]?.length)
  return (
    <section className="stack" aria-labelledby="services-title">
      <div className="stack-sm">
        <h2 id="services-title">Do you want it installed?</h2>
        <p className="muted">The workshop can do this work at your place. You pay for it after it's done, not with the order.</p>
      </div>
      {able.map(({ key, line, offered }) => (
        <fieldset key={key} className="choices">
          <legend>{line.quantity} × {line.title}</legend>
          {offered.map((s) => {
            const on = !!chosen[key]?.includes(s.kind)
            const times = s.kind === "measuring" ? 1 : line.quantity
            return (
              <label key={s.kind} className="choice">
                <input type="checkbox" checked={on} onChange={() => onChange(key, on ? chosen[key].filter((k) => k !== s.kind) : [...(chosen[key] ?? []), s.kind])} />
                <span>
                  <span className="between"><strong>{SITE_WORK[s.kind].name}</strong><strong className="num">{s.price === null ? "Price after a look" : s.price === 0 ? "Free" : kes(s.price * times)}</strong></span>
                  <span className="muted">{s.note ?? SITE_WORK[s.kind].about}</span>
                </span>
              </label>
            )
          })}
        </fieldset>
      ))}
      {any && address && (
        <div className="field">
          <label htmlFor="work-address">Where will the work be done?</label>
          <input id="work-address" required maxLength={300} placeholder="Estate or road, house, and nearest landmark" value={address.value} onChange={(e) => address.onChange(e.target.value)} />
        </div>
      )}
    </section>
  )
}
