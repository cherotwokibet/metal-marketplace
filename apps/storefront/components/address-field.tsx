"use client"
import { PinField, spotOf } from "@acme/map-pin"
import { api } from "@/lib/client"

export type Place = { site_address: string; lat: number | null; lng: number | null }
export const noPlace: Place = { site_address: "", lat: null, lng: null }

type Props = { id: string; label: string; value: Place; onChange: (change: Partial<Place>) => void; placeholder?: string; pinHint?: string }

/** Every address a buyer types comes with a pin, because most homes here have no street number. The pin is their choice. */
export function AddressField({ id, label, value, onChange, placeholder = "Estate or road, house, and nearest landmark", pinHint = "Optional. It takes them straight to your gate." }: Props) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} required maxLength={300} placeholder={placeholder} value={value.site_address} onChange={(e) => onChange({ site_address: e.target.value })} />
      <PinField value={spotOf(value)} hint={pinHint} onChange={(spot) => onChange({ lat: spot?.lat ?? null, lng: spot?.lng ?? null })}
        expand={async (link) => (await api<{ link: string }>("me/place", { link })).link} />
    </div>
  )
}
