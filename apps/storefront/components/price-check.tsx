"use client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { estimate, itemHref, kes } from "@/lib/format"
import type { Item } from "@/lib/types"
import { UnitSelect, useSize } from "./size-fields"

/** The first thing on the home page: pick something, type a size, see the price. */
export function PriceCheck({ items }: { items: Item[] }) {
  const router = useRouter()
  const [id, setId] = useState(items[0].offer_id)
  const size = useSize({ width: 1200, height: 1200 })
  const item = items.find((i) => i.offer_id === id) ?? items[0]
  const p = item.pricing
  const h = p.mode === "per_sqft" ? size.h : null
  const result = estimate(p, size.w, h)

  function open() {
    const q = new URLSearchParams({ from: item.workshop.handle, ...(size.w ? { w: String(size.w) } : {}), ...(h ? { h: String(h) } : {}) })
    router.push(`${itemHref(item.handle, item.workshop.handle).split("?")[0]}?${q}`)
  }

  return (
    <form className="price-check stack" onSubmit={(e) => { e.preventDefault(); open() }}>
      <h2>What would yours cost?</h2>
      <div className="field">
        <label htmlFor="pc-item">Item</label>
        <select id="pc-item" value={id} onChange={(e) => setId(e.target.value)}>
          {items.map((i) => <option key={i.offer_id} value={i.offer_id}>{i.title}</option>)}
        </select>
      </div>
      <div className="size-line">
        <div className="field"><label htmlFor="pc-w">{p.mode === "per_metre" ? "Length" : "Width"}</label><input id="pc-w" inputMode="decimal" value={size.width} onChange={(e) => size.setWidth(e.target.value.replace(",", "."))} /></div>
        {p.mode === "per_sqft" && <div className="field"><label htmlFor="pc-h">Height</label><input id="pc-h" inputMode="decimal" value={size.height} onChange={(e) => size.setHeight(e.target.value.replace(",", "."))} /></div>}
        <div className="field"><UnitSelect id="pc-unit" unit={size.unit} onChange={size.setUnit} /></div>
      </div>
      <div className="price-line">
        <output aria-live="polite">{"price" in result ? <span className="total">{kes(result.price)}</span> : <span className="error">{result.problem}</span>}</output>
        <button className="btn">See this item</button>
      </div>
    </form>
  )
}
