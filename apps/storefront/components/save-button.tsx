"use client"
import { toggleSaved, useSaved } from "@/lib/client"
import { Icon } from "./icons"

export function SaveButton({ offer_id, title, words = false }: { offer_id: string; title: string; words?: boolean }) {
  const on = useSaved().includes(offer_id)
  return (
    <button type="button" className={`save ${words ? "words" : ""}`} aria-pressed={on} onClick={() => toggleSaved(offer_id)}>
      <Icon name="heart" fill={on} size={22} />{words ? (on ? "Saved" : "Save for later") : <span className="sr">Save {title}</span>}
    </button>
  )
}
