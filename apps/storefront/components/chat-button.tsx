import { site } from "@/lib/site"

/** Shows only when the shop has a number to chat with. */
export function ChatButton() {
  if (!site.whatsapp) return null
  return (
    <a className="chat-button" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(`Hello ${site.name}, I have a question about `)}`} target="_blank" rel="noreferrer">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8.2 19z" /></svg>
      Chat on WhatsApp
    </a>
  )
}
