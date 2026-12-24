"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { api, ApiError, hasDesign, lineKey as keyOf, pricedLine, setBasket, useBasket } from "@/lib/client"
import { dropFiles } from "@/lib/held-files"
import type { BasketLine, Draft, OrderKind, Zone } from "@/lib/types"
import { BasketSummary } from "./basket-summary"
import { LineDesign } from "./design-fields"
import { Fulfilment, noFulfilment } from "./fulfilment"
import type { Picked } from "./media-picker"
import { ServiceFields } from "./service-fields"
import { SignIn } from "./sign-in"

export function Checkout({ zones, signedIn }: { zones: Zone[]; signedIn: boolean }) {
  const router = useRouter()
  const lines = useBasket()
  const [ready, setReady] = useState(signedIn)
  const [fulfilment, setFulfilment] = useState(noFulfilment)
  const [name, setName] = useState("")
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [files, setFiles] = useState<Record<string, Picked>>({})
  const [opened, setOpened] = useState<string[]>([])
  const [services, setServices] = useState<Record<string, OrderKind[]>>({})
  // One key per visit: if the reply is lost and they press again, they get the same order and not a second one.
  const key = useRef("")
  const { method, zone_id } = fulfilment

  // Workshops don't travel to other towns.
  const asked = JSON.stringify(lines.map((l) => ({ ...pricedLine(l), services: method === "courier" ? [] : services[keyOf(l)] ?? [] })))
  useEffect(() => {
    const lines = JSON.parse(asked) as object[]
    if (!lines.length) return
    let current = true
    const priced = method === "pickup" || zone_id ? { lines, method, zone_id } : { lines, method: "pickup" }
    api<{ workshops: Draft[] }>("price", priced)
      .then((r) => { if (current) { setDrafts(r.workshops); setError("") } })
      .catch((e: ApiError) => { if (current) setError(e.message) })
    return () => { current = false }
  }, [asked, method, zone_id])

  const uploading = lines.some((l) => files[keyOf(l)]?.busy ?? !!l.held_files?.length)
  const failed = lines.some((l) => files[keyOf(l)]?.failed)
  const wished = lines.some(hasDesign)

  const offeredFor = (l: BasketLine) => method === "courier" ? [] : drafts.flatMap((d) => d.items)
    .find((i) => i.offer_id === l.offer_id && (i.metadata.width_mm ?? null) === l.width_mm && (i.metadata.height_mm ?? null) === l.height_mm)?.offered ?? []
  const atHome = method !== "courier" && lines.some((l) => services[keyOf(l)]?.length)

  async function place() {
    if (failed) return setError("One of your files didn't go through. Try it again or remove it.")
    setBusy(true)
    setError("")
    key.current ||= crypto.randomUUID()
    try {
      const { orders } = await api<{ orders: { order_id: string }[] }>("me/orders", {
        key: key.current, buyer_name: name,
        // An address typed before switching to collection isn't needed, unless work is done there.
        fulfilment: method === "pickup" && !atHome ? { ...fulfilment, site_address: "", lat: null, lng: null } : fulfilment,
        lines: lines.map((l) => ({ ...pricedLine(l), services: atHome ? services[keyOf(l)] ?? [] : [], design_note: l.design_note, design_files: files[keyOf(l)]?.files })),
      })
      router.push(orders.length === 1 ? `/orders/${orders[0].order_id}?new=1` : "/orders?new=1")
      void dropFiles(lines.flatMap((l) => l.held_files ?? []))
      setBasket([])
    } catch (e) {
      const failed = e as ApiError
      if (failed.status === 401) setReady(false)
      // The server answered no, so nothing was placed and a changed order needs a fresh key.
      if (failed.status >= 400 && failed.status < 500) key.current = ""
      setError(failed.message)
      setBusy(false)
    }
  }

  if (!lines.length) {
    return busy ? <p>Opening your order…</p> : (
      <div className="stack narrow">
        <h1>Your basket is empty</h1>
        <div className="row"><Link href="/items" className="btn">See items and prices</Link><Link href="/orders" className="btn plain">My orders</Link></div>
      </div>
    )
  }
  return (
    <div className="stack">
      <h1>Place your order</h1>
      <div className="split">
        {ready ? (
          <form className="panel stack" onSubmit={(e) => { e.preventDefault(); void place() }}>
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input id="name" autoComplete="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <section className="stack-sm" aria-labelledby="design-title">
              <h2 id="design-title">The design you want</h2>
              <p className="muted">Want it a certain way? Tell the workshop and show them.</p>
              <ul className="rows">
                {lines.map((l) => (
                  <li key={keyOf(l)} className="stack-sm">
                    <h3>{l.quantity} × {l.title}{l.width_mm && <span className="muted num">, {l.width_mm}{l.height_mm ? ` × ${l.height_mm}` : ""} mm</span>}</h3>
                    {lines.length === 1 || hasDesign(l) || opened.includes(keyOf(l))
                      ? <LineDesign line={l} onPicked={(p) => { setFiles((all) => ({ ...all, [keyOf(l)]: p })); setOpened((all) => (all.includes(keyOf(l)) ? all : [...all, keyOf(l)])) }} />
                      : <div><button type="button" className="btn plain" onClick={() => setOpened([...opened, keyOf(l)])}>Add instructions, pictures or a video<span className="sr"> for {l.title}</span></button></div>}
                  </li>
                ))}
              </ul>
            </section>
            <Fulfilment zones={zones} value={fulfilment} onChange={setFulfilment} />
            <ServiceFields lines={lines.map((l) => ({ key: keyOf(l), line: l, offered: offeredFor(l) }))} chosen={services}
              onChange={(k, kinds) => setServices((all) => ({ ...all, [k]: kinds }))}
              address={method === "pickup" ? { value: fulfilment.site_address, onChange: (site_address) => setFulfilment({ ...fulfilment, site_address }) } : null} />
            <p className="notice">You don't pay now. We'll call you to check the sizes before the workshop starts.{wished && " Then the workshop writes down the design, price and date, and starts only when you agree."}</p>
            {error && <p role="alert" className="error">{error}</p>}
            <button className="btn wide" disabled={busy || uploading}>{busy ? "Placing your order…" : uploading ? "Waiting for your files…" : "Place order"}</button>
            <p className="small muted">By ordering you agree to our <Link href="/terms">terms</Link> and <Link href="/privacy">privacy notice</Link>.</p>
          </form>
        ) : (
          <SignIn onDone={() => setReady(true)} why="We use your number to confirm the order and send your collection code. No password needed." />
        )}
        <div className="stick">{drafts.length > 0 && <BasketSummary drafts={drafts} delivery={method !== "pickup"} />}</div>
      </div>
    </div>
  )
}
