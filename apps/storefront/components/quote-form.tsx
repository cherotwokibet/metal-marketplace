"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { api, type ApiError } from "@/lib/client"
import { MAX_QUANTITY } from "@/lib/format"
import { SITE_WORK } from "@/lib/site-work"
import { AddressField, noPlace } from "./address-field"
import { MediaPicker, nothingPicked } from "./media-picker"
import { SignIn } from "./sign-in"

type Props = {
  categories: { handle: string; name: string }[]; signedIn: boolean
  /** A common job the buyer tapped, so the form doesn't open empty. */
  start?: { job: string; name: string; category: string; tell: string }
}

export function QuoteForm({ categories, signedIn, start }: Props) {
  const router = useRouter()
  const [ready, setReady] = useState(signedIn)
  const [files, setFiles] = useState(nothingPicked)
  const [place, setPlace] = useState(noPlace)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const text = (name: string) => String(form.get(name) ?? "").trim()
    const number = (name: string) => (text(name) ? Math.round(Number(text(name))) : null)
    setBusy(true)
    setError("")
    try {
      const { request } = await api<{ request: { id: string } }>("me/quote-requests", {
        buyer_name: text("buyer_name"), category: text("category"), item_type: text("item_type"), description: text("description"),
        width_mm: number("width_mm"), height_mm: number("height_mm"), quantity: number("quantity") ?? 1,
        material: text("material"), finish: text("finish"), ...place, needed_by: text("needed_by") || null,
        photos: files.files, site_work: form.getAll("site_work"),
      })
      router.push(`/quotes/${request.id}?new=1`)
    } catch (e) {
      if ((e as ApiError).status === 401) setReady(false)
      setError((e as ApiError).message)
      setBusy(false)
    }
  }

  return (
    <div className={start ? "split" : ""}>
    <div className="stack narrow">
      <h1>{start ? `Get quotes: ${start.name.toLowerCase()}` : "Get quotes for a custom job"}</h1>
      <p>Tell us what you need. Up to five workshops that do this kind of work send you a price. They only see your phone number if you accept.</p>
      {!ready ? <SignIn onDone={() => setReady(true)} why="We'll text you when a quote comes in. No password needed." /> : (
        <form className="panel stack" onSubmit={submit}>
          <div className="field">
            <label htmlFor="category">Kind of work</label>
            <select id="category" name="category" required defaultValue={categories.some((c) => c.handle === start?.category) ? start?.category : ""}>
              <option value="" disabled>Choose one</option>
              {categories.map((c) => <option key={c.handle} value={c.handle}>{c.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="item_type">What do you need made?</label>
            <input id="item_type" name="item_type" defaultValue={start?.name} required maxLength={120} placeholder="Sliding gate for a driveway" />
          </div>
          <div className="field">
            <label htmlFor="description">Describe it</label>
            <textarea id="description" name="description" defaultValue={start?.tell} required maxLength={3000} aria-describedby="description-hint" />
            <span id="description-hint" className="hint">The style, how it opens, and what it is fixed to.</span>
          </div>
          <div className="pair">
            <div className="field"><label htmlFor="width_mm">Width in mm</label><input id="width_mm" name="width_mm" type="number" min={1} max={50000} inputMode="numeric" /></div>
            <div className="field"><label htmlFor="height_mm">Height in mm</label><input id="height_mm" name="height_mm" type="number" min={1} max={50000} inputMode="numeric" /></div>
          </div>
          <p className="hint">Leave the size blank if a workshop needs to come and measure.</p>
          <div className="pair">
            <div className="field"><label htmlFor="quantity">How many?</label><input id="quantity" name="quantity" type="number" min={1} max={MAX_QUANTITY} defaultValue={1} inputMode="numeric" /></div>
            <div className="field">
              <label htmlFor="material">Material</label>
              <select id="material" name="material"><option>Mild steel</option><option>Stainless steel</option><option>Aluminium</option><option>Not sure</option></select>
            </div>
          </div>
          <div className="field"><label htmlFor="finish">Finish or colour <span className="hint">Optional</span></label><input id="finish" name="finish" maxLength={60} placeholder="Black gloss paint" /></div>
          <MediaPicker onChange={setFiles} label="Pictures and videos of the design you want" hint="A photo of one you like, a sketch, or a video of the place it goes." />
          <fieldset className="choices">
            <legend>Work at your place <span className="hint">Optional</span></legend>
            {(["installation", "removal"] as const).map((k) => (
              <label key={k} className="choice">
                <input type="checkbox" name="site_work" value={k} />
                <span><strong>{SITE_WORK[k].name}</strong><br /><span className="muted">{SITE_WORK[k].about} Workshops add it to their price.</span></span>
              </label>
            ))}
          </fieldset>
          <AddressField id="site_address" label="Where is it for?" placeholder="Estate or road, and town" value={place} onChange={(change) => setPlace((p) => ({ ...p, ...change }))}
            pinHint="Optional. Only the workshop you choose sees the exact spot." />
          <div className="field"><label htmlFor="needed_by">Needed by <span className="hint">Optional</span></label><input id="needed_by" name="needed_by" type="date" min={new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date())} /></div>
          <div className="field"><label htmlFor="buyer_name">Your name</label><input id="buyer_name" name="buyer_name" autoComplete="name" required maxLength={80} /></div>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="btn wide" disabled={busy || files.busy}>{busy ? "Sending…" : files.busy ? "Waiting for your files…" : "Send to workshops"}</button>
        </form>
      )}
    </div>
    {start && (
      <figure className="stick sample-figure">
        <img src={`/samples/${start.job}.jpg`} alt="" width={800} height={600} />
        <figcaption className="small muted">Not a real photo. We made this sample with AI. Describe yours, or add photos of one you like.</figcaption>
      </figure>
    )}
    </div>
  )
}
