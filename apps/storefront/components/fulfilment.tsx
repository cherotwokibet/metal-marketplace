"use client"
import { kes } from "@/lib/format"
import type { Zone } from "@/lib/types"
import { AddressField, noPlace, type Place } from "./address-field"

export type FulfilmentValue = Place & { method: "pickup" | "delivery" | "courier"; zone_id: string | null; note: string }
export const noFulfilment: FulfilmentValue = { method: "pickup", zone_id: null, note: "", ...noPlace }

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
  const set = (patch: Partial<FulfilmentValue>) => onChange({ ...value, ...patch })
  const areas = zones.filter((z) => z.kind === value.method)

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
          <AddressField id="address" label="Address and nearest landmark" value={value} onChange={set} />
        </>
      )}
      <div className="field">
        <label htmlFor="note">Anything we should know about collecting or delivery? <span className="hint">Optional</span></label>
        <input id="note" maxLength={500} value={value.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
    </div>
  )
}
