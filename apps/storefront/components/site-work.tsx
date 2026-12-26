"use client"
import { PinLink, spotOf } from "@acme/map-pin"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api, type ApiError } from "@/lib/client"
import { day, kes, paymentMethod } from "@/lib/format"
import { SITE_WORK, todayInNairobi, visitDay } from "@/lib/site-work"
import type { Order, SiteJob, SiteKind } from "@/lib/types"
import { AddressField, type Place } from "./address-field"
import { Media } from "./media"
import { MediaPicker, nothingPicked } from "./media-picker"

const isOpen = (j: SiteJob) => ["asked", "offered", "agreed"].includes(j.status)

/** Installation, repairs and upkeep for one order: what is booked, and how to ask for more. */
export function SiteWork({ order: o }: { order: Order }) {
  const [asking, setAsking] = useState(false)
  if (!o.site_jobs.length && !o.can_ask.length) return null
  const completed = o.status === "completed"
  const covered = completed && !!o.warranty_until && new Date(o.warranty_until) > new Date()
  return (
    <section className={`panel stack${o.site_jobs.some((j) => j.status === "offered") ? " ask" : ""}`} id="site-work">
      <div className="stack-sm">
        <h2>{o.site_jobs.length ? "Work at your place" : completed ? "Need it repaired or looked after?" : "Want it installed?"}</h2>
        {!o.site_jobs.length && <p className="muted">{completed ? `${o.workshop?.name ?? "The workshop"} can come back.${covered ? ` Repairs of their own work are free until ${day(o.warranty_until!)}.` : ""}` : "Ask the workshop to do it. You pay after it's done."}</p>}
      </div>
      {o.site_jobs.length > 0 && <ul className="rows">{o.site_jobs.map((j) => <Job key={j.id} job={j} order={o} />)}</ul>}
      {asking ? <Ask order={o} covered={covered} onDone={() => setAsking(false)} />
        : o.can_ask.length > 0 && <div><button className="btn plain" onClick={() => setAsking(true)}>{completed ? "Ask for a repair or other work" : "Ask for installation"}</button></div>}
    </section>
  )
}

function Job({ job: j, order: o }: { job: SiteJob; order: Order }) {
  const router = useRouter()
  const [stopping, setStopping] = useState(false)
  const [why, setWhy] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const workshop = o.workshop?.name ?? "The workshop"
  const waiting = o.status === "placed"
  const label = { asked: "Waiting for a price", offered: "Your answer", agreed: j.visit_on ? "Booked" : "Day to be set", done: "Done", cancelled: "Cancelled" }[j.status]

  async function answer(body: object) {
    setBusy(true)
    setError("")
    try {
      await api(`me/site-jobs/${j.id}/answer`, body)
      setStopping(false)
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(false)
      // Also after a refusal: the workshop may have just changed the price.
      router.refresh()
    }
  }
  return (
    <li className="stack-sm">
      <div className="between"><h3>{SITE_WORK[j.kind].name}</h3><span className={`tag ${j.status === "offered" ? "live" : j.status === "done" ? "good" : ""}`}>{label}</span></div>
      <p className="lines">{j.covers}</p>
      <Media files={j.files} alt="What you sent" />
      {j.status !== "cancelled" && (
        <dl className="specs">
          <dt>Price</dt>
          <dd className="num">{j.price === null ? `${workshop} will ${waiting ? "tell you after our call" : "answer you here"}` : j.price === 0 ? "Nothing extra to pay" : <><strong>{kes(j.price)}</strong>{j.status !== "done" && ", paid after the work"}</>}</dd>
          {j.visit_on && <><dt>Day</dt><dd>{visitDay(j.visit_on)}</dd></>}
          {!j.visit_on && j.wanted_on && <><dt>You asked for</dt><dd>{visitDay(j.wanted_on)}</dd></>}
          {j.site_address && <><dt>Where</dt><dd>{j.site_address} <PinLink spot={spotOf(j)}>See the pin</PinLink></dd></>}
          {j.offer_note && <><dt>Workshop's note</dt><dd className="lines">{j.offer_note}</dd></>}
          {j.payment && <><dt>Paid</dt><dd>{day(j.payment.received_at)}, {paymentMethod[j.payment.method] ?? j.payment.method}</dd></>}
        </dl>
      )}
      {j.status === "cancelled" && j.cancel_reason && <p className="muted">{j.cancel_reason}</p>}
      {j.done_note && <p className="lines">{j.done_note}</p>}
      <Media files={j.done_photos} alt="Finished work" />
      {j.status === "agreed" && !!j.price && <p className="muted small">Pay the workshop only when the work is done.</p>}
      {isOpen(j) && (stopping ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void answer({ answer: "cancelled", note: why }) }}>
          <div className="field"><label htmlFor={`why-${j.id}`}>Why don't you want it?</label><input id={`why-${j.id}`} required maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} /></div>
          <div className="row"><button className="btn" disabled={busy}>{busy ? "Sending…" : j.status === "offered" ? "Say no" : "Cancel this work"}</button><button type="button" className="link" onClick={() => setStopping(false)}>Go back</button></div>
        </form>
      ) : (
        <div className="row">
          {j.status === "offered" && <button className="btn" disabled={busy} onClick={() => void answer({ answer: "agreed", price: j.price })}>{busy ? "Sending…" : `Yes, ${kes(j.price!)}`}</button>}
          <button className={j.status === "offered" ? "btn plain" : "link"} onClick={() => setStopping(true)}>{j.status === "offered" ? "No, thank you" : "Cancel this work"}<span className="sr">: {SITE_WORK[j.kind].name}</span></button>
        </div>
      ))}
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  )
}

function Ask({ order: o, covered, onDone }: { order: Order; covered: boolean; onDone: () => void }) {
  const router = useRouter()
  const [kind, setKind] = useState<SiteKind>(o.can_ask[0])
  const [covers, setCovers] = useState("")
  const [place, setPlace] = useState<Place>({ site_address: o.site_address ?? "", lat: o.lat, lng: o.lng })
  const [wanted, setWanted] = useState("")
  const [picked, setPicked] = useState(nothingPicked)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function send() {
    setBusy(true)
    setError("")
    try {
      await api(`me/orders/${o.order_id}/site-jobs`, { kind, covers, ...place, wanted_on: wanted || null, files: picked.files })
      onDone()
      router.refresh()
    } catch (e) {
      setError((e as ApiError).message)
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void send() }}>
      <fieldset className="choices">
        <legend>What do you need?</legend>
        {o.can_ask.map((k) => (
          <label key={k} className="choice">
            <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
            <span><strong>{SITE_WORK[k].name}</strong><br /><span className="muted">{k === "repair" && covered ? `Free until ${day(o.warranty_until!)} if the workshop's own work failed.` : SITE_WORK[k].about}</span></span>
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="covers">{kind === "repair" ? "What is wrong?" : "Tell the workshop about it"}</label>
        <textarea id="covers" required maxLength={1000} rows={3} value={covers} onChange={(e) => setCovers(e.target.value)} placeholder={kind === "repair" ? "The gate drags on the ground when it opens" : "Two windows on the ground floor, brick wall"} style={{ minHeight: "5rem" }} />
      </div>
      <MediaPicker onChange={setPicked} label="Pictures or a video" hint="They help the workshop bring the right tools." />
      <AddressField id="ask-address" label="Where is it?" value={place} onChange={(change) => setPlace((p) => ({ ...p, ...change }))} />
      <div className="field"><label htmlFor="wanted">Best day for you <span className="hint">Optional</span></label><input id="wanted" type="date" min={todayInNairobi()} value={wanted} onChange={(e) => setWanted(e.target.value)} /></div>
      <p className="notice">The workshop answers with a price and a day. Nothing is booked until you say yes{covered && kind === "repair" ? ", unless it's free" : ""}.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="row"><button className="btn" disabled={busy || picked.busy}>{busy ? "Sending…" : picked.busy ? "Waiting for your files…" : "Send request"}</button><button type="button" className="link" onClick={onDone}>Go back</button></div>
    </form>
  )
}
