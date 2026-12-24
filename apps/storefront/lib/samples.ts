/** Pictures in `public/samples` were made with AI. They show the kind of item, not a workshop's own work. */
export const isSample = (url: string | null) => !!url && url.includes("/samples/")

/** Jobs that are always priced by quote. Each opens the quote form with the first answers filled in. */
export const JOBS = [
  { job: "sliding-gate", name: "Sliding gate", note: "For a sloping or short driveway", category: "gates", tell: "Sliding gate on a rail. By hand or with a motor." },
  { job: "carport", name: "Carport", note: "One car, two cars or a whole parking area", category: "structures", tell: "Carport with a roof. Number of cars and the kind of roof I want:" },
  { job: "outdoor-stairs", name: "Outdoor stairs", note: "Straight, turning or spiral", category: "structures", tell: "Outdoor stairs with a handrail. Height from the ground to the floor above:" },
  { job: "tank-stand", name: "Tank stand", note: "For a rooftop or ground tank", category: "structures", tell: "Stand for a water tank. Tank size in litres and the height I need:" },
  { job: "balcony-railing", name: "Balcony railing", note: "Bars, flat bar or stainless", category: "railings", tell: "Balcony railing. Total length and the style I like:" },
  { job: "roof-trusses", name: "Roof trusses", note: "Made in the workshop, lifted into place", category: "structures", tell: "Steel roof trusses. Span between the walls and the kind of roof sheets:" },
] as const

/** Shorter names for the picture buttons, where a long name would not fit on a phone. */
const SHORT_NAMES: Record<string, string> = { grills: "Grills", accessories: "Brackets", structures: "Structures" }
export const shortName = (c: { handle: string; name: string }) => SHORT_NAMES[c.handle] ?? c.name

/** Names for kinds of work that have no item in the shop, so nothing else tells us their name. */
export const WORK_NAMES: Record<string, string> = {
  windows: "Windows", doors: "Doors", gates: "Gates", grills: "Window grills", "curtain-rods": "Curtain rods",
  railings: "Railings", accessories: "Brackets and accessories", structures: "Carports, stairs and stands",
}
