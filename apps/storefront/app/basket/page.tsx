"use client"
import Link from "next/link"
import { useEffect, useState } from "react"
import { BasketSummary } from "@/components/basket-summary"
import { Drawing } from "@/components/drawing"
import { LineDesign } from "@/components/design-fields"
import { Quantity } from "@/components/quantity"
import { api, type ApiError, changeLine, hasDesign, lineKey, pricedLine, setBasket, useBasket } from "@/lib/client"
import { itemHref } from "@/lib/format"
import { dropFiles } from "@/lib/held-files"
import type { Draft } from "@/lib/types"

export default function Basket() {
  const lines = useBasket()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [error, setError] = useState("")
  const [changing, setChanging] = useState("")
  const asked = JSON.stringify(lines.map(pricedLine))

  useEffect(() => {
    const lines = JSON.parse(asked) as object[]
    if (!lines.length) return
    let current = true
    api<{ workshops: Draft[] }>("price", { lines, method: "pickup" })
      .then((r) => { if (current) { setDrafts(r.workshops); setError("") } })
      .catch((e: ApiError) => { if (current) { setDrafts([]); setError(e.message) } })
    return () => { current = false }
  }, [asked])

  if (!lines.length) {
    return (
      <div className="stack narrow">
        <h1>Your basket is empty</h1>
        <p>Pick an item, enter your size, and it shows up here with its price.</p>
        <div><Link href="/items" className="btn">See items and prices</Link></div>
      </div>
    )
  }
  return (
    <div className="stack">
      <h1>Your basket</h1>
      <div className="split">
        <ul className="panel rows">
          {lines.map((l) => (
            <li key={lineKey(l)} className="row" style={{ flexWrap: "nowrap", alignItems: "start" }}>
              <div style={{ width: "5rem", flex: "none" }}><Drawing category={l.category} width={l.width_mm} height={l.height_mm} /></div>
              <div className="stack-sm" style={{ flex: 1 }}>
                <h3><Link href={itemHref(l.handle, l.workshop)}>{l.title}</Link></h3>
                {l.width_mm && <span className="muted num">{l.width_mm}{l.height_mm ? ` × ${l.height_mm}` : ""} mm</span>}
                <div className="row">
                  <Quantity value={l.quantity} label={l.title} onChange={(quantity) => changeLine(lineKey(l), { quantity })} />
                  <button className="link" onClick={() => { void dropFiles(l.held_files ?? []); setBasket(lines.filter((x) => x !== l)) }}>Remove<span className="sr"> {l.title}</span></button>
                </div>
                {changing === lineKey(l) ? <LineDesign line={l} hold /> : hasDesign(l) && (
                  <p className="lines"><strong>Your design:</strong> {[l.design_note?.trim(), l.held_files?.length && `${l.held_files.length} ${l.held_files.length === 1 ? "picture or video" : "pictures and videos"}`].filter(Boolean).join("\n")}</p>
                )}
                <div><button type="button" className="link" style={{ textAlign: "left" }} onClick={() => setChanging(changing === lineKey(l) ? "" : lineKey(l))}>{changing === lineKey(l) ? "Done" : hasDesign(l) ? "Change the design" : "Add instructions, pictures or a video"}<span className="sr"> for {l.title}</span></button></div>
              </div>
            </li>
          ))}
        </ul>
        <div className="stack stick">
          {error ? <p role="alert" className="error">{error}</p> : drafts.length ? <BasketSummary drafts={drafts} delivery={false} /> : <p className="muted">Working out the price…</p>}
          <Link href="/checkout" className="btn wide">Continue to order</Link>
          <p className="small muted">You don't pay now. Delivery is added on the next page if you need it.</p>
        </div>
      </div>
    </div>
  )
}
