"use client"
import Link from "next/link"
import { type ReactNode, useState } from "react"
import { addToBasket } from "@/lib/client"
import { estimate, kes } from "@/lib/format"
import type { Item } from "@/lib/types"
import { Drawing } from "./drawing"
import { Quantity } from "./quantity"

const UNITS = { mm: 1, cm: 10, ft: 304.8 } as const
type Unit = keyof typeof UNITS
const toMm = (text: string, unit: Unit) => {
  const n = Number.parseFloat(text)
  return Number.isFinite(n) && n > 0 ? Math.round(n * UNITS[unit]) : null
}
const show = (mm: number, unit: Unit) => String(Math.round((mm / UNITS[unit]) * 1000) / 1000)

export function SizePicker({ item, children }: { item: Item; children: ReactNode }) {
  const p = item.pricing
  const [unit, setUnit] = useState<Unit>("mm")
  const [width, setWidth] = useState("")
  const [height, setHeight] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [tried, setTried] = useState(false)

  const w = p.mode === "fixed" ? null : toMm(width, unit)
  const h = p.mode === "per_sqft" ? toMm(height, unit) : null
  const result = estimate(p, w, h)
  const category = item.categories[0]?.handle ?? ""
  const limits = (min: number | null, max: number | null) => (min && max ? `${show(min, unit)} to ${show(max, unit)} ${unit}` : "")
  const typed = p.mode === "per_sqft" ? w && h : w

  function changeUnit(next: Unit) {
    const convert = (text: string) => { const mm = toMm(text, unit); return mm ? show(mm, next) : "" }
    setWidth(convert(width))
    setHeight(convert(height))
    setUnit(next)
  }

  function add() {
    setTried(true)
    if ("problem" in result) return
    addToBasket({ offer_id: item.offer_id, handle: item.handle, workshop: item.workshop.handle, title: item.title, category, quantity, width_mm: w, height_mm: h })
    setAdded(true)
  }

  const size = (id: string, name: string, value: string, set: (v: string) => void, min: number | null, max: number | null) => (
    <div className="field">
      <label htmlFor={id}>{name}</label>
      <input id={id} inputMode="decimal" value={value} aria-describedby={`${id}-hint`}
        onChange={(e) => { set(e.target.value.replace(",", ".")); setAdded(false) }} />
      <span id={`${id}-hint`} className="hint">{limits(min, max)}</span>
    </div>
  )

  return (
    <div className="split">
      <div className="stack stick">
        <div className="drawing">
          <Drawing category={category} width={w} height={h} dimensions={p.mode !== "fixed"}
            label={w ? `Drawing at ${w}${h ? ` by ${h}` : ""} millimetres` : `Drawing of ${item.title}`} />
        </div>
        {item.images.length > 0 && <div className="photos">{item.images.map((src) => <img key={src} src={src} alt="" loading="lazy" />)}</div>}
      </div>
      <div className="stack">
        {children}
        <form className="panel stack" onSubmit={(e) => { e.preventDefault(); add() }}>
          {p.mode !== "fixed" && (
            <>
              <div className="between">
                <h2>Your size</h2>
                <div>
                  <label htmlFor="unit" className="sr">Unit</label>
                  <select id="unit" value={unit} onChange={(e) => changeUnit(e.target.value as Unit)} style={{ width: "auto" }}>
                    <option value="mm">Millimetres</option><option value="cm">Centimetres</option><option value="ft">Feet</option>
                  </select>
                </div>
              </div>
              <div className={p.mode === "per_sqft" ? "pair" : ""} style={{ alignItems: "start" }}>
                {size("width", p.mode === "per_metre" ? "Length" : "Width", width, setWidth, p.min_width_mm, p.max_width_mm)}
                {p.mode === "per_sqft" && size("height", "Height", height, setHeight, p.min_height_mm, p.max_height_mm)}
              </div>
            </>
          )}
          <div className="between" style={{ alignItems: "center" }}>
            <Quantity value={quantity} onChange={(n) => { setQuantity(n); setAdded(false) }} label={item.title} />
            <output className="total" aria-live="polite">{"price" in result ? kes(result.price * quantity) : ""}</output>
          </div>
          {"price" in result && p.mode !== "fixed" && result.price === p.min_charge && <p className="hint">This is the smallest charge for this item.</p>}
          {"problem" in result && (tried || typed) && <p role="alert" className="error">{result.problem}</p>}
          <button className="btn wide">Add to basket</button>
          {added && <p role="status" className="notice good">Added. <Link href="/basket">Go to your basket</Link></p>}
        </form>
        <p className="small muted">Not sure of the size? Order your best guess and tell us when we call to confirm.</p>
      </div>
    </div>
  )
}
