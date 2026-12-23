"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { api, ApiError, setBasket, useBasket } from "@/lib/client"
import type { Draft, Zone } from "@/lib/types"
import { BasketSummary } from "./basket-summary"
import { Fulfilment, noFulfilment } from "./fulfilment"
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
  // One key per visit: if the reply is lost and they press again, they get the same order and not a second one.
  const key = useRef("")
  const { method, zone_id } = fulfilment

  useEffect(() => {
    if (!lines.length) return
    let current = true
    const priced = method === "pickup" || zone_id ? { lines, method, zone_id } : { lines, method: "pickup" }
    api<{ workshops: Draft[] }>("price", priced)
      .then((r) => { if (current) { setDrafts(r.workshops); setError("") } })
      .catch((e: ApiError) => { if (current) setError(e.message) })
    return () => { current = false }
  }, [lines, method, zone_id])

  async function place() {
    setBusy(true)
    setError("")
    key.current ||= crypto.randomUUID()
    try {
      const { orders } = await api<{ orders: { order_id: string }[] }>("me/orders", { key: key.current, buyer_name: name, lines, fulfilment })
      router.push(orders.length === 1 ? `/orders/${orders[0].order_id}?new=1` : "/orders?new=1")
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
            <Fulfilment zones={zones} value={fulfilment} onChange={setFulfilment} />
            <p className="notice">You don't pay now. We'll call you to check the sizes before the workshop starts.</p>
            {error && <p role="alert" className="error">{error}</p>}
            <button className="btn wide" disabled={busy}>{busy ? "Placing your order…" : "Place order"}</button>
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
