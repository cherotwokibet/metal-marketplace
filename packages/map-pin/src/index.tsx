"use client"
import type { Map as LeafletMap } from "leaflet"
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react"
import { ELDORET, inKenya, mapLink, readPlace, shortLink, type Spot } from "./place"

export * from "./place"

/**
 * Map pictures come from OpenStreetMap: free, and no account or key. Their rules ask for the credit line on the map and
 * promise no uptime, so a busy shop should move to a paid map host. Only this line changes.
 */
const TILES = { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", maxZoom: 19, credit: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' }
/** Further out than this, one finger covers a whole estate. */
const CLOSE_ENOUGH = 16

type Props = {
  value: Spot | null
  onChange: (spot: Spot | null) => void
  /** Asks our server where one of Google's short links leads, and gives back the full link. */
  expand: (link: string) => Promise<string>
  hint?: string
  title?: string
}

/** Goes under an address box. The words say where it is, and the pin takes them to the gate. */
export function PinField({ value, onChange, expand, hint, title = "Put the pin on your gate" }: Props) {
  const [open, setOpen] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  // The button they came from may be gone by now, so the keyboard goes back to the one in its place.
  const back = () => { setOpen(false); requestAnimationFrame(() => row.current?.querySelector("button")?.focus()) }
  return (
    <div className="pin">
      <div className="pin-row" ref={row}>
        {value ? (
          <>
            <span className="pin-set" role="status"><PinMark />Pin added</span>
            <button type="button" className="pin-link" onClick={() => setOpen(true)}>See or move it</button>
            <button type="button" className="pin-link" onClick={() => onChange(null)}>Remove<span className="pin-sr"> the pin</span></button>
          </>
        ) : <button type="button" className="pin-button" onClick={() => setOpen(true)}><PinMark />Add a pin on the map</button>}
      </div>
      {!value && hint && <span className="pin-hint">{hint}</span>}
      {open && <PinDialog start={value} title={title} expand={expand} onClose={back} onChoose={(s) => { onChange(s); back() }} />}
    </div>
  )
}

/** Words that open the spot in Google Maps. */
export const PinLink = ({ spot, children = "Open in maps" }: { spot: Spot | null; children?: string }) =>
  spot && <a className="pin-open" href={mapLink(spot)} target="_blank" rel="noreferrer">{children}</a>

const PinMark = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z" /><circle cx="12" cy="9.6" r="2.3" />
  </svg>
)

function PinDialog({ start, title, expand, onClose, onChoose }: { start: Spot | null; title: string; expand: Props["expand"]; onClose: () => void; onChoose: (s: Spot) => void }) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const [zoom, setZoom] = useState(0)
  // The map opens on the town, so the pin counts only after they have moved it themselves.
  const [moved, setMoved] = useState(!!start)
  const [say, setSay] = useState("")
  const [wrong, setWrong] = useState("")
  const [link, setLink] = useState("")
  const [busy, setBusy] = useState<"" | "finding" | "reading">("")

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    let gone = false
    let watch: ResizeObserver | undefined
    // The map code loads only when somebody opens it.
    void import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return
      const m = L.map(box.current, { maxZoom: TILES.maxZoom, minZoom: 6 }).setView(start ?? ELDORET, start ? 18 : 14)
      m.attributionControl.setPrefix(false)
      L.tileLayer(TILES.url, { maxZoom: TILES.maxZoom, attribution: TILES.credit })
        .on("tileerror", () => setWrong("The map isn't loading. Check your connection, or use your location or a map link."))
        .on("tileload", () => setWrong((w) => (w.startsWith("The map isn't") ? "" : w)))
        .addTo(m)
      const first = m.getCenter()
      m.on("moveend", () => { if (!m.getCenter().equals(first, 1e-5)) setMoved(true); setZoom(m.getZoom()) })
      setZoom(m.getZoom())
      // The words below come and go, and the pin must stay on its spot when the map grows or shrinks.
      watch = new ResizeObserver(() => m.invalidateSize({ animate: false }))
      watch.observe(box.current)
      map.current = m
    }).catch(() => { if (!gone) setWrong("The map couldn't open. Check your connection and try again.") })
    return () => {
      gone = true
      watch?.disconnect()
      map.current?.remove()
      map.current = null
      el.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the map is made once, from where the pin was when it opened
  }, [])

  function show(spot: Spot, at: number, words: string) {
    if (!inKenya(spot)) return setWrong("That spot isn't in Kenya. Check it and try again.")
    map.current?.setView(spot, at, { animate: false })
    setMoved(true)
    setWrong("")
    setSay(words)
  }

  function findMe() {
    if (!navigator.geolocation) return setWrong("This phone can't share its location. Move the map instead.")
    setBusy("finding")
    setWrong("")
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy("")
        const near = Math.round(coords.accuracy)
        show({ lat: coords.latitude, lng: coords.longitude }, near > 1000 ? 13 : near > 200 ? 15 : 18,
          near > 200 ? "Your phone only knows roughly where you are. Move the map to the right spot." : `Found you, to within about ${Math.max(near, 5)} metres. Move the map if the pin is off.`)
      },
      (e) => {
        setBusy("")
        setWrong(e.code === e.PERMISSION_DENIED
          ? "Your phone didn't share its location. Allow it for this site in your browser's settings, or move the map."
          : "We couldn't find you. Turn on location on your phone, or move the map.")
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 }
    )
  }

  async function readLink() {
    if (!link.trim()) return setWrong("Paste a map link first")
    setBusy("reading")
    setWrong("")
    try {
      const short = shortLink(link)
      const spot = readPlace(link) ?? (short ? readPlace(await expand(short)) : null)
      if (spot) show(spot, 18, "This is the spot from the link. Move the map if the pin is off.")
      else setWrong("That link doesn't hold an exact spot. In Google Maps, press and hold on the place to drop a pin, then share that.")
    } catch (e) {
      setWrong((e as Error).message)
    } finally {
      setBusy("")
    }
  }

  function choose() {
    const c = map.current?.getCenter()
    if (!c) return
    const spot = { lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) }
    if (inKenya(spot)) onChoose(spot)
    else setWrong("That spot isn't in Kenya. Check it and try again.")
  }

  const close = zoom >= CLOSE_ENOUGH
  // This box sits inside the order form, so Enter must not send the order.
  const onKey = (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); void readLink() } }
  return (
    <dialog ref={dialog} className="pin-dialog" aria-labelledby={`${id}-title`} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="pin-head">
        <h2 id={`${id}-title`}>{title}</h2>
        <button type="button" className="pin-close" aria-label="Close the map" onClick={onClose}>
          <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="pin-map">
        <div ref={box} className="pin-canvas" role="application" aria-label="Map. Move it with the arrow keys, and zoom with plus and minus." />
        <svg className="pin-marker" viewBox="0 0 32 42" width="38" height="50" aria-hidden="true"><path d="M16 41S2 26 2 15.5a14 14 0 0 1 28 0C30 26 16 41 16 41z" fill="#a23a1e" stroke="#fff" strokeWidth="2" /><circle cx="16" cy="15.5" r="5" fill="#fff" /></svg>
        <button type="button" className="pin-button pin-me" disabled={!!busy} onClick={findMe}><PinMark />{busy === "finding" ? "Finding you…" : "Use my location"}</button>
      </div>
      <div className="pin-foot">
        <p role="status">{say || "Move the map until the pin is on the right spot. Or use your location if you are there now."}</p>
        {wrong && <p role="alert" className="pin-wrong">{wrong}</p>}
        <details>
          <summary>Have a map link? Paste it</summary>
          <div className="pin-paste">
            <input aria-label="Google Maps or WhatsApp location link" placeholder="Link from Google Maps or WhatsApp" value={link} maxLength={2000} onChange={(e) => setLink(e.target.value)} onKeyDown={onKey} />
            <button type="button" className="pin-button" disabled={!!busy} onClick={() => void readLink()}>{busy === "reading" ? "Looking…" : "Find it"}</button>
          </div>
        </details>
        <button type="button" className="pin-button pin-use" disabled={!moved} onClick={() => (close ? choose() : map.current?.setZoom(CLOSE_ENOUGH + 1))}>{moved && !close ? "Zoom in closer" : "Use this spot"}</button>
      </div>
    </dialog>
  )
}
