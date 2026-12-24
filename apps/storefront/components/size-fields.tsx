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

export const UnitSelect = ({ id, unit, onChange }: { id: string; unit: Unit; onChange: (u: Unit) => void }) => (
  <>
    <label htmlFor={id} className="sr">Unit</label>
    <select id={id} value={unit} onChange={(e) => onChange(e.target.value as Unit)} style={{ width: "auto" }}>
      <option value="cm">Centimetres</option><option value="mm">Millimetres</option><option value="ft">Feet</option>
    </select>
  </>
)
