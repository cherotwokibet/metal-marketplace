"use client"
import { useState } from "react"
import { show, toMm, type Unit } from "@/lib/size"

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
  return { unit, setUnit, width, setWidth, height, setHeight, w: toMm(width, unit), h: toMm(height, unit) }
}

/** All three units are in view, so changing one takes a single tap. */
export const UnitPicker = ({ name, unit, onChange }: { name: string; unit: Unit; onChange: (u: Unit) => void }) => (
  <div className="units" role="radiogroup" aria-label="Measure in">
    {([["cm", "Centimetres"], ["mm", "Millimetres"], ["ft", "Feet"]] as const).map(([u, long]) => (
      <label key={u}><input type="radio" className="sr" name={name} checked={unit === u} onChange={() => onChange(u)} aria-label={`${long} (${u})`} /><span>{u}</span></label>
    ))}
  </div>
)
