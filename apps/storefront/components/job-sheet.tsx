"use client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api, type ApiError } from "@/lib/client"
import { day, dayTime, kes } from "@/lib/format"
import type { JobSheet as Sheet, Order } from "@/lib/types"
import { Media } from "./media"

function Terms({ sheet: s }: { sheet: Sheet }) {
  return (
    <>
      <dl className="specs">
        <dt>What we make</dt><dd className="lines">{s.work}</dd>
        <dt>Materials</dt><dd className="lines">{s.materials}</dd>
        <dt>Finish</dt><dd className="lines">{s.finish}</dd>
        {s.extras && <><dt>Also agreed</dt><dd className="lines">{s.extras}</dd></>}
        <dt>Ready by</dt><dd>{day(s.ready_by)}</dd>
        {s.price_change !== 0 && <><dt>Price change</dt><dd className="num">{s.price_change > 0 ? "+" : "−"} {kes(Math.abs(s.price_change))}<br /><span className="muted">{s.price_reason}</span></dd></>}
        <dt>Deposit</dt><dd className="num">{s.deposit_required ? kes(s.deposit_required) : "None"}</dd>
        <dt>Total to pay</dt><dd className="num"><strong>{kes(s.total)}</strong></dd>
      </dl>
      <Media files={s.files} alt="Design" />
    </>
  )
}

/** What the workshop will make, by when and for how much. Nothing starts until the buyer says yes to it. */
export function JobSheet({ order: o }: { order: Order }) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const workshop = o.workshop?.name ?? "The workshop"
  const latest = o.job_sheets.find((s) => s.status !== "replaced")
  const standing = o.job_sheets.find((s) => s.status === "agreed")

  async function answer(sheet: Sheet, yes: boolean) {
    setBusy(true)
    setError("")
    try {
      await api(`me/orders/${o.order_id}/job-sheet`, { sheet_id: sheet.id, answer: yes ? "agreed" : "changes", note: yes ? null : note })
      setAsking(false)
      setNote("")
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(false)
      // Also after a refusal: the workshop may have just sent a newer sheet.
      router.refresh()
    }
  }

  if (!latest) {
    if (o.agreement !== "to_write" || !["placed", "confirmed"].includes(o.status)) return null
    return (
      <section className="panel stack-sm">
        <h2>Agree the details first</h2>
        <p>{o.status === "placed" ? "After our call, " : ""}{workshop} will write down the design, sizes, materials, price and date for you to check here. Work starts only when you agree.</p>
      </section>
    )
  }
  const open = latest.status === "sent" && ["confirmed", "preparing"].includes(o.status)
  return (
    <section className={`panel stack${open ? " ask" : ""}`} id="job-sheet">
      <div className="between">
        <h2>{open ? standing ? "Check this change" : "Check the job sheet" : "Job sheet"}</h2>
        <span className={`tag ${latest.status === "agreed" ? "good" : open ? "live" : ""}`}>{latest.status === "agreed" ? "Agreed" : latest.status === "changes" ? "Changes asked" : "Your answer"}</span>
      </div>
      {open && <p>{workshop} wrote this on {dayTime(latest.created_at)}. {standing ? "The work carries on as agreed before unless you say yes to this." : "Work starts only when you agree."} Check every line.</p>}
      {latest.status === "agreed" && latest.answered_at && <p className="muted">{latest.answered_by === "admin" ? "You agreed to this by phone" : "You agreed to this"} on {dayTime(latest.answered_at)}.</p>}
      {latest.status === "changes" && <p className="notice">You asked for: {latest.answer_note}<br />{workshop} will send a new job sheet.</p>}
      <Terms sheet={latest} />
      {open && (asking ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void answer(latest, false) }}>
          <div className="field">
            <label htmlFor="changes">What should change?</label>
            <textarea id="changes" required maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="row"><button className="btn" disabled={busy}>{busy ? "Sending…" : "Send"}</button><button type="button" className="link" onClick={() => setAsking(false)}>Go back</button></div>
        </form>
      ) : (
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => void answer(latest, true)}>{busy ? "Sending…" : `I agree, ${kes(latest.total)}`}</button>
          <button className="btn plain" disabled={busy} onClick={() => setAsking(true)}>Ask for changes</button>
        </div>
      ))}
      {error && <p role="alert" className="error">{error}</p>}
      {standing && standing.id !== latest.id && <details><summary>What you agreed before</summary><div className="stack"><Terms sheet={standing} /></div></details>}
    </section>
  )
}
