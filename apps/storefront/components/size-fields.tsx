"use client"
import { useState } from "react"

const UNITS = { cm: 10, mm: 1, ft: 304.8 } as const
export type Unit = keyof typeof UNITS

export const toMm = (text: string, unit: Unit) => {
  const n = Number.parseFloat(text)
  return Number.isFinite(n) && n > 0 ? Math.round(n * UNITS[unit]) : null
}
export const show = (mm: number, unit: Unit) => String(Math.round((mm / UNITS[unit]) * 1000) / 1000)

/** Width and height as the buyer types them, in the unit they like, and as whole millimetres for the price. */
export function useSize(start?: { width?: number | null; height?: number | null }) {
  const [unit, setUnitOnly] = useState<Unit>("cm")
  const [width, setWidth] = useState(start?.width ? show(start.width, "cm") : "")
  const [height, setHeight] = useState(start?.height ? show(start.height, "cm") : "")
  const setUnit = (next: Unit) => {
    const convert = (text: string) => { const mm = toMm(text, unit); return mm ? show(mm, next) : "" }
    setWidth(convert(width))
    setHeight(convert(height))
    setUnitOnly(next)
  }
  const setMm = (w: number, h: number) => { setWidth(show(w, unit)); setHeight(show(h, unit)) }
  return { unit, setUnit, setMm, width, setWidth, height, setHeight, w: toMm(width, unit), h: toMm(height, unit) }
}

/** All three units are in view, so changing one takes a single tap. */
export const UnitPicker = ({ name, unit, onChange }: { name: string; unit: Unit; onChange: (u: Unit) => void }) => (
  <div className="units" role="radiogroup" aria-label="Measure in">
    {([["cm", "Centimetres"], ["mm", "Millimetres"], ["ft", "Feet"]] as const).map(([u, long]) => (
      <label key={u}><input type="radio" className="sr" name={name} checked={unit === u} onChange={() => onChange(u)} aria-label={`${long} (${u})`} /><span>{u}</span></label>
    ))}
  </div>
)
