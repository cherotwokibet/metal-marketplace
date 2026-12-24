"use client"
import { useEffect, useRef, useState } from "react"
import { changeLine, lineKey } from "@/lib/client"
import { dropFiles, heldFiles, holdFiles } from "@/lib/held-files"
import type { BasketLine } from "@/lib/types"
import { MediaPicker, type Picked } from "./media-picker"

type Props = {
  id: string; note: string; onNote: (note: string) => void; onPicked: (p: Picked) => void
  /** Files stay in the browser until the buyer has signed in. */
  hold?: boolean; start?: File[]
}

/** What the buyer wants done differently, in words, pictures and videos. */
export const DesignInput = ({ id, note, onNote, onPicked, hold, start }: Props) => (
  <div className="stack">
    <div className="field">
      <label htmlFor={id}>Your instructions <span className="hint">Optional</span></label>
      <textarea id={id} className="short" maxLength={2000} value={note} onChange={(e) => onNote(e.target.value)}
        placeholder="The pattern you like, the colour, which side it opens, where the lock goes" />
    </div>
    <MediaPicker onChange={onPicked} hold={hold} start={start} hint="A photo of one you like, a sketch, or a video of the place it goes." />
  </div>
)

/** The same for a line that is in the basket. Every change is kept with the line. */
export function LineDesign({ line, hold, onPicked }: { line: BasketLine; hold?: boolean; onPicked?: (p: Picked) => void }) {
  const key = lineKey(line)
  const [start, setStart] = useState<File[]>()
  const [lost, setLost] = useState(false)
  const kept = useRef(line.held_files ?? [])

  useEffect(() => {
    let current = true
    void heldFiles(kept.current).then((files) => { if (current) { setLost(files.length < kept.current.length); setStart(files) } })
    return () => { current = false }
  }, [])

  async function picked(p: Picked) {
    onPicked?.(p)
    const now = await holdFiles(p.held)
    if (now.join() === kept.current.join()) return
    const gone = kept.current.filter((id) => !now.includes(id))
    kept.current = now
    changeLine(key, { held_files: now })
    await dropFiles(gone)
  }
  if (!start) return <p className="muted">Opening your files…</p>
  return (
    <>
      {lost && <p role="status" className="notice">Some of your files are no longer on this device. Please add them again.</p>}
      <DesignInput id={`design-${key}`} note={line.design_note ?? ""} onNote={(design_note) => changeLine(key, { design_note })} hold={hold} start={start} onPicked={(p) => void picked(p)} />
    </>
  )
}
