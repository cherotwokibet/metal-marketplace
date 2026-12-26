"use client"
import Link from "next/link"
import { type ReactNode, useRef, useState } from "react"
import { addToBasket } from "@/lib/client"
import { holdFiles } from "@/lib/held-files"
import { estimate, isVideo, kes } from "@/lib/format"
import { isSample } from "@/lib/samples"
import { show } from "@/lib/size"
import type { Item } from "@/lib/types"
import { DesignInput } from "./design-fields"
import { Drawing } from "./drawing"
import { Icon } from "./icons"
import { nothingPicked } from "./media-picker"
import { Quantity } from "./quantity"
import { SaveButton } from "./save-button"
import { UnitPicker, useSize } from "./size-fields"

type Props = { item: Item; children: ReactNode; start?: { width: number | null; height: number | null } }

export function SizePicker({ item, children, start }: Props) {
  const p = item.pricing
  const sized = p.mode !== "fixed"
  const { unit, setUnit, width, setWidth, height, setHeight, w: typedW, h: typedH } = useSize(start)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [note, setNote] = useState("")
  const [picked, setPicked] = useState(nothingPicked)
  // A new key clears the pictures once they are in the basket.
  const [round, setRound] = useState(0)
  const [tried, setTried] = useState(false)
  // Keeping the pictures takes a moment, and a second tap in that time must not add the item again.
  const adding = useRef(false)
  // The drawing shows the size as it is typed, so it comes forward as soon as there is one.
  const pictures = item.images.length ? item.images : item.thumbnail ? [item.thumbnail] : []
  const views = [...pictures, ...item.videos]
  const [view, setView] = useState<string>(views[0] && !start?.width ? views[0] : "drawing")

  const w = sized ? typedW : null
  const h = p.mode === "per_sqft" ? typedH : null
  const result = estimate(p, w, h, (mm) => `${show(mm, unit)} ${unit}`)
  const category = item.categories[0]?.handle ?? ""
  const limits = (min: number | null, max: number | null) => (min && max ? `${show(min, unit)} to ${show(max, unit)} ${unit}` : "")
  const typed = p.mode === "per_sqft" ? w && h : w
  const price = "price" in result ? kes(result.price * quantity) : ""

  async function add() {
    setTried(true)
    if ("problem" in result || adding.current) return
    adding.current = true
    try {
      addToBasket({ offer_id: item.offer_id, handle: item.handle, workshop: item.workshop.handle, title: item.title, category, quantity, width_mm: w, height_mm: h, design_note: note.trim(), held_files: await holdFiles(picked.held) })
      setNote("")
      setPicked(nothingPicked)
      setRound(round + 1)
      setAdded(true)
    } finally {
      adding.current = false
    }
  }

  const size = (id: string, name: string, value: string, set: (v: string) => void, min: number | null, max: number | null) => (
    <div className="field">
      <label htmlFor={id}>{name}</label>
      <input id={id} inputMode="decimal" value={value} aria-describedby={`${id}-hint`}
        onFocus={() => setView("drawing")}
        onChange={(e) => { set(e.target.value); setAdded(false) }} />
      <span id={`${id}-hint`} className="hint">{limits(min, max)}</span>
    </div>
  )

  return (
    <div className="split">
      <div className="stack-sm stick gallery">
        <figure>
          {view === "drawing" ? (
            <div className="drawing">
              <Drawing category={category} width={w} height={h} dimensions={sized}
                label={w ? `Drawing at ${w}${h ? ` by ${h}` : ""} millimetres` : `Drawing of ${item.title}`} />
            </div>
          ) : isVideo(view) ? <video key={view} src={view} controls playsInline preload="metadata" aria-label={`Video of ${item.title}`} />
            : <img src={view} alt={item.title} width={800} height={600} />}
          {isSample(view) && <figcaption className="sample">Sample picture</figcaption>}
        </figure>
        {views.length > 0 && (
          <div className="thumbs" role="group" aria-label="Pictures">
            {pictures.map((src, i) => <button key={src} type="button" aria-pressed={view === src} aria-label={`Picture ${i + 1}`} onClick={() => setView(src)}><img src={src} alt="" loading="lazy" /></button>)}
            {item.videos.map((src, i) => <button key={src} type="button" className="thumb-video" aria-pressed={view === src} aria-label={`Video ${i + 1}`} onClick={() => setView(src)}><video src={`${src}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} /><Icon name="play" size={26} fill /></button>)}
            <button type="button" aria-pressed={view === "drawing"} onClick={() => setView("drawing")} className="thumb-drawing" aria-label={sized ? "Drawing at your size" : "Drawing"}><Drawing category={category} /></button>
          </div>
        )}
        {isSample(pictures[0] ?? null) && <p className="small muted">This is not a real photo. We made it with AI to show the style. Ask to see the workshop's own work when we call.</p>}
      </div>
      <div className="stack">
        {children}
        <form id="buy" className="panel stack" onSubmit={(e) => { e.preventDefault(); void add() }}>
          {sized && (
            <>
              <div className="between" style={{ alignItems: "center" }}>
                <h2>Your size</h2>
                <UnitPicker name="unit" unit={unit} onChange={setUnit} />
              </div>
              <div className={p.mode === "per_sqft" ? "pair" : ""} style={{ alignItems: "start" }}>
                {size("width", p.mode === "per_metre" ? "Length" : "Width", width, setWidth, p.min_width_mm, p.max_width_mm)}
                {p.mode === "per_sqft" && size("height", "Height", height, setHeight, p.min_height_mm, p.max_height_mm)}
              </div>
            </>
          )}
          <section className="stack-sm" aria-labelledby="design-title">
            <h2 id="design-title">The design you want</h2>
            <p className="muted">Want it a certain way? Tell {item.workshop.name} and show them. Work starts only when you both agree.</p>
            <DesignInput key={round} id="design" note={note} onNote={(n) => { setNote(n); setAdded(false) }} hold onPicked={setPicked} />
          </section>
          <div className="between" style={{ alignItems: "center" }}>
            <Quantity value={quantity} onChange={(n) => { setQuantity(n); setAdded(false) }} label={item.title} />
            <output className="total" aria-live="polite">{price}</output>
          </div>
          {"price" in result && sized && result.price === p.min_charge && <p className="hint">This is the smallest charge for this item.</p>}
          {"problem" in result && (tried || typed) && <p role="alert" className="error">{result.problem}</p>}
          <div className={`buy-bar${price ? " ready" : ""}`}>
            <span className="buy-price num" aria-hidden="true">{price}</span>
            <button className="btn wide">Add to basket</button>
          </div>
          {added && <p role="status" className="notice good">Added. <Link href="/basket">Go to your basket</Link></p>}
          <SaveButton offer_id={item.offer_id} title={item.title} words />
        </form>
        <p className="small muted">Not sure of the size? Order your best guess and tell us when we call to confirm.</p>
      </div>
    </div>
  )
}
