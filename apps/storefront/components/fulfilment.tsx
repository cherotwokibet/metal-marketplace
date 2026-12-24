"use client"
import { useState } from "react"
import { kes } from "@/lib/format"
import type { Zone } from "@/lib/types"

export type FulfilmentValue = {
  method: "pickup" | "delivery" | "courier"; zone_id: string | null; site_address: string; note: string; lat: number | null; lng: number | null
}
export const noFulfilment: FulfilmentValue = { method: "pickup", zone_id: null, site_address: "", note: "", lat: null, lng: null }

const METHODS = [
  { value: "pickup", title: "Pick it up", text: "Pay at the workshop when you collect." },
  { value: "delivery", title: "Deliver around Eldoret", text: "Pay the rider in cash or by M-Pesa till." },
  { value: "courier", title: "Send to another town", text: "Pay in full before we send it by courier." },
] as const

const zoneFees = (z: Zone) => {
  const rates = [z.rate_s, z.rate_m, z.rate_l, z.rate_xl].filter((r) => r !== null)
  return rates.length ? `from ${kes(Math.min(...rates))}` : "fee agreed on the call"
}

export function Fulfilment({ zones, value, onChange }: { zones: Zone[]; value: FulfilmentValue; onChange: (v: FulfilmentValue) => void }) {
  const [pin, setPin] = useState("")
  const set = (patch: Partial<FulfilmentValue>) => onChange({ ...value, ...patch })
  const areas = zones.filter((z) => z.kind === value.method)

  function sharePin() {
    setPin("Finding you…")
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => { set({ lat: coords.latitude, lng: coords.longitude }); setPin("Location added") },
      () => setPin("We couldn't get your location. The address is enough."),
      { timeout: 10_000 }
    )
  }

  return (
    <div className="stack">
      <fieldset className="choices">
        <legend>How do you want to get it?</legend>
        {METHODS.map((m) => (
          <label key={m.value} className="choice">
            <input type="radio" name="method" checked={value.method === m.value} onChange={() => set({ method: m.value, zone_id: null })} />
            <span><strong>{m.title}</strong><br /><span className="muted">{m.text}</span></span>
          </label>
        ))}
      </fieldset>
      {value.method !== "pickup" && (
        <>
          <div className="field">
            <label htmlFor="zone">Area</label>
            <select id="zone" required value={value.zone_id ?? ""} onChange={(e) => set({ zone_id: e.target.value || null })}>
              <option value="">Choose your area</option>
              {areas.map((z) => <option key={z.id} value={z.id}>{z.name}, {zoneFees(z)}</option>)}
            </select>
            {areas.find((z) => z.id === value.zone_id)?.areas && <span className="hint">{areas.find((z) => z.id === value.zone_id)!.areas}</span>}
          </div>
          <div className="field">
            <label htmlFor="address">Address and nearest landmark</label>
            <input id="address" required maxLength={300} value={value.site_address} onChange={(e) => set({ site_address: e.target.value })} />
          </div>
          {value.method === "delivery" && (
            <div className="row">
              <button type="button" className="btn plain" onClick={sharePin}>Add my location</button>
              <span role="status" className="small muted">{pin}</span>
            </div>
          )}
        </>
      )}
      <div className="field">
        <label htmlFor="note">Anything we should know about collecting or delivery? <span className="hint">Optional</span></label>
        <input id="note" maxLength={500} value={value.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
    </div>
  )
}
