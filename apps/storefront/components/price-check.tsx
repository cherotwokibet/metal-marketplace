"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { categoriesOf } from "@/lib/categories"
import { days, estimate, fromPrice, itemHref, kes } from "@/lib/format"
import { shortName } from "@/lib/samples"
import type { Item } from "@/lib/types"
import { Icon, kindIcon } from "./icons"
import { show, UnitPicker, useSize } from "./size-fields"

/** The first thing on the home page: pick something, type a size, see the price. */
export function PriceCheck({ items }: { items: Item[] }) {
  const router = useRouter()
  const kinds = categoriesOf(items).filter((c) => items.some((i) => i.categories[0]?.handle === c.handle))
  const [id, setId] = useState(items[0].offer_id)
  const size = useSize({ width: 1200, height: 1200 })
  const item = items.find((i) => i.offer_id === id) ?? items[0]
  const p = item.pricing
  const kind = item.categories[0]?.handle
  const ofKind = items.filter((i) => i.categories[0]?.handle === kind)
  const h = p.mode === "per_sqft" ? size.h : null
  const result = estimate(p, p.mode === "fixed" ? null : size.w, h, (mm) => `${show(mm, size.unit)} ${size.unit}`)

  /** A new item starts at a size it can be made in, so the price is there at once. */
  function choose(next: Item) {
    setId(next.offer_id)
    const r = next.pricing
    if (!("problem" in estimate(r, size.w, r.mode === "per_sqft" ? size.h : null))) return
    size.setMm(r.min_width_mm ?? 1200, r.min_height_mm ?? 1200)
  }

  function open() {
    const q = new URLSearchParams({ from: item.workshop.handle, ...(p.mode !== "fixed" && size.w ? { w: String(size.w) } : {}), ...(h ? { h: String(h) } : {}) })
    router.push(`${itemHref(item.handle, item.workshop.handle).split("?")[0]}?${q}`)
  }

  return (
    <form className="price-check" onSubmit={(e) => { e.preventDefault(); open() }}>
      <h2 className="sr">What would yours cost?</h2>
      <div className="picks" role="group" aria-label="Kind of item">
        {kinds.map((c) => (
          <button key={c.handle} type="button" aria-pressed={c.handle === kind} onClick={() => choose(items.find((i) => i.categories[0]?.handle === c.handle)!)}><Icon name={kindIcon(c.handle)} />{shortName(c)}</button>
        ))}
        <Link href="/quote"><Icon name="quote" />Other job</Link>
      </div>
      <div className="pc-line">
        {ofKind.length > 4 ? (
          <div className="field pc-item">
            <label htmlFor="pc-item">Item</label>
            <select id="pc-item" value={id} onChange={(e) => choose(items.find((i) => i.offer_id === e.target.value)!)}>
              {ofKind.map((i) => <option key={i.offer_id} value={i.offer_id}>{i.title}</option>)}
            </select>
          </div>
        ) : ofKind.length > 1 ? (
          <div className="pc-item pc-options" role="group" aria-label="Item">
            {ofKind.map((i) => <button key={i.offer_id} type="button" aria-pressed={i === item} onClick={() => choose(i)}><strong>{i.title}</strong><span>{i.pricing.mode === "fixed" ? "" : "From "}{kes(fromPrice(i.pricing))}</span></button>)}
          </div>
        ) : <p className="pc-item pc-only">{item.title}</p>}
        {p.mode !== "fixed" && <>
          <div className="pc-unit"><span className="label" aria-hidden="true">Your size in</span><UnitPicker name="pc-unit" unit={size.unit} onChange={size.setUnit} /></div>
          <div className="field"><label htmlFor="pc-w">{p.mode === "per_metre" ? "Length" : "Width"}</label><input id="pc-w" inputMode="decimal" value={size.width} onChange={(e) => size.setWidth(e.target.value.replace(",", "."))} /></div>
          {p.mode === "per_sqft" && <div className="field"><label htmlFor="pc-h">Height</label><input id="pc-h" inputMode="decimal" value={size.height} onChange={(e) => size.setHeight(e.target.value.replace(",", "."))} /></div>}
        </>}
        <output aria-live="polite" className="pc-price">
          {"price" in result ? <><span className="muted small">Your price</span><strong className="total">{kes(result.price)}</strong><span className="pc-ready">{days(item.lead_time_days)}</span></> : <span className="error">{result.problem}</span>}
        </output>
        <button className="btn">Order this<Icon name="right" size={20} /></button>
      </div>
    </form>
  )
}
