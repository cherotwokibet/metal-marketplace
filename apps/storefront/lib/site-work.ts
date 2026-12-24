import type { SiteKind } from "./types"

/** Work at the buyer's place, in the words buyers use. */
export const SITE_WORK: Record<SiteKind, { name: string; about: string }> = {
  measuring: { name: "Measure first", about: "The workshop visits and measures before it makes anything." },
  removal: { name: "Take out the old one", about: "They remove what is there now." },
  installation: { name: "Installation", about: "They bring their tools and fix it in place." },
  repair: { name: "Repair", about: "Something is broken, stuck or came loose." },
  repaint: { name: "Repainting", about: "Rust off and a fresh coat." },
  servicing: { name: "Checking and oiling", about: "Hinges, locks and rollers looked after." },
}

const parts = (iso: string) => new Date(`${iso}T00:00:00Z`)
/** A calendar day such as "Tue, 5 Jan". It has no time, so no time zone may move it. */
export const visitDay = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(parts(iso))
export const todayInNairobi = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date())
