"use client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api, type ApiError } from "@/lib/client"
import type { Order } from "@/lib/types"
import { MediaPicker, nothingPicked } from "./media-picker"

export function OrderActions({ order }: { order: Order }) {
  const router = useRouter()
  const [open, setOpen] = useState<"" | "cancel" | "problem">("")
  const [text, setText] = useState("")
  const [files, setFiles] = useState(nothingPicked)
  const [stars, setStars] = useState(0)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function send(work: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await work()
      setOpen("")
      setText("")
      setFiles(nothingPicked)
      router.refresh()
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(false)
    }
  }
  const url = `me/orders/${order.order_id}`
  const review = () => send(() => api(`${url}/review`, { rating: stars, note }))
  const cancel = () => send(() => api(`${url}/cancel`, { reason: text }))
  const problem = () => send(() => api(`${url}/dispute`, { reason: text, photos: files.files }))
  const canReport = ["ready_for_pickup", "out_for_delivery", "delivery_failed", "completed"].includes(order.status) && !order.disputes.some((d) => d.status !== "resolved")

  return (
    <>
      {order.disputes.map((d) => (
        <section key={d.id} className="panel stack-sm">
          <h2>{d.status === "resolved" ? "Problem resolved" : "We're looking into your problem"}</h2>
          <p>{d.reason}</p>
          {d.workshop_reply && <p><strong>The workshop says:</strong> {d.workshop_reply}</p>}
          {d.resolution && <p><strong>Our decision:</strong> {d.resolution}</p>}
        </section>
      ))}
      {order.status === "completed" && (order.my_rating ? (
        <p className="notice good">You gave this workshop {order.my_rating} out of 5. Thank you.</p>
      ) : (
        <form className="panel stack" onSubmit={(e) => { e.preventDefault(); void review() }}>
          <h2>How did {order.workshop?.name ?? "the workshop"} do?</h2>
          <fieldset className="stars">
            <legend className="sr">Rating out of 5</legend>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" className={n <= stars ? "on" : ""} aria-label={`${n} out of 5`} aria-pressed={n === stars} onClick={() => setStars(n)}>★</button>
            ))}
          </fieldset>
          <div className="field">
            <label htmlFor="review">Tell other buyers about it <span className="hint">Optional</span></label>
            <textarea id="review" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {error && !open && <p role="alert" className="error">{error}</p>}
          <div><button className="btn" disabled={busy || !stars}>Send review</button></div>
        </form>
      ))}
      {open ? (
        <form className="panel stack" onSubmit={(e) => { e.preventDefault(); void (open === "cancel" ? cancel() : problem()) }}>
          <h2>{open === "cancel" ? "Cancel this order" : "Report a problem"}</h2>
          <div className="field">
            <label htmlFor="reason">{open === "cancel" ? "Why are you cancelling?" : "What went wrong?"}</label>
            <textarea id="reason" required maxLength={open === "cancel" ? 500 : 2000} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {open === "problem" && <MediaPicker onChange={setFiles} />}
          {error && <p role="alert" className="error">{error}</p>}
          <div className="row">
            <button className="btn" disabled={busy || files.busy}>{busy ? "Sending…" : files.busy ? "Waiting for your files…" : open === "cancel" ? "Cancel order" : "Send report"}</button>
            <button type="button" className="link" onClick={() => { setOpen(""); setFiles(nothingPicked) }}>Go back</button>
          </div>
        </form>
      ) : (
        <div className="row">
          {order.status === "placed" && <button className="btn plain" onClick={() => setOpen("cancel")}>Cancel this order</button>}
          {canReport && <button className="btn plain" onClick={() => setOpen("problem")}>Report a problem</button>}
        </div>
      )}
    </>
  )
}
