"use client"
import { useState } from "react"
import type { BasketLine } from "@/lib/types"
import { MediaPicker, nothingPicked, type Picked } from "./media-picker"

export type Design = { note: string } & Picked
export const noDesign: Design = { note: "", ...nothingPicked }

/** What the buyer wants done differently, kept with the item it is about. */
export function DesignFields({ line, open: startOpen, value, onChange }: { line: BasketLine; open: boolean; value: Design; onChange: (patch: Partial<Design>) => void }) {
  const [open, setOpen] = useState(startOpen)
  const id = `design-${line.offer_id}-${line.width_mm}-${line.height_mm}`
  return (
    <li className="stack-sm">
      <div className="between">
        <h3>{line.quantity} × {line.title}{line.width_mm && <span className="muted num">, {line.width_mm}{line.height_mm ? ` × ${line.height_mm}` : ""} mm</span>}</h3>
      </div>
      {open ? (
        <div className="stack">
          <div className="field">
            <label htmlFor={id}>Your instructions <span className="hint">Optional</span></label>
            <textarea id={id} maxLength={2000} value={value.note} onChange={(e) => onChange({ note: e.target.value })}
              placeholder="The pattern you like, the colour, which side it opens, where the lock goes" />
          </div>
          <MediaPicker onChange={onChange} label="Pictures and videos of the design you want" hint="A photo of one you like, a sketch, or a video of the place it goes." />
        </div>
      ) : <div><button type="button" className="btn plain" onClick={() => setOpen(true)}>Add instructions, pictures or a video<span className="sr"> for {line.title}</span></button></div>}
    </li>
  )
}
