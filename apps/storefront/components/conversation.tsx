"use client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { api, type ApiError } from "@/lib/client"
import { dayTime } from "@/lib/format"
import type { Order } from "@/lib/types"
import { Media } from "./media"
import { MediaPicker, nothingPicked } from "./media-picker"

/** One place for everyone on the job: the buyer, the workshop and our office. */
export function Conversation({ order: o }: { order: Order }) {
  const router = useRouter()
  const [body, setBody] = useState("")
  const [picked, setPicked] = useState(nothingPicked)
  // A new key clears the picker once its files are sent.
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const workshop = o.workshop?.name ?? "The workshop"
  const names = { buyer: "You", workshop, admin: "Our office" }

  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh() }, 30_000)
    return () => clearInterval(timer)
  }, [router])

  async function send() {
    setBusy(true)
    setError("")
    try {
      await api(`me/orders/${o.order_id}/messages`, { body, files: picked.files })
      setBody("")
      setPicked(nothingPicked)
      setRound(round + 1)
      router.refresh()
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel stack" id="messages">
      <div className="stack-sm">
        <h2>Messages</h2>
        <p className="muted">{o.status === "placed" ? `Our office reads these now. ${workshop} joins once we've confirmed your order.` : `You, ${workshop} and our office all see these.`}</p>
      </div>
      {o.messages.length > 0 && (
        <ul className="chat">
          {o.messages.map((m) => (
            <li key={m.id} className={m.sender === "buyer" ? "mine" : ""}>
              <span className="small"><strong>{names[m.sender]}</strong> <span className="muted">{dayTime(m.created_at)}</span></span>
              {m.body && <p className="lines">{m.body}</p>}
              <Media files={m.files} alt={`From ${names[m.sender]}`} />
            </li>
          ))}
        </ul>
      )}
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void send() }}>
        <div className="field">
          <label htmlFor="message">Write a message</label>
          <textarea id="message" rows={3} maxLength={2000} required={!picked.files.length} value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: "5rem" }} />
        </div>
        <MediaPicker key={round} onChange={setPicked} />
        {error && <p role="alert" className="error">{error}</p>}
        <div><button className="btn" disabled={busy || picked.busy}>{busy ? "Sending…" : picked.busy ? "Waiting for your files…" : "Send message"}</button></div>
      </form>
    </section>
  )
}
