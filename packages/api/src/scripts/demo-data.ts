import type { SiteKind } from "../lib/site-work"
import type { QuoteLine } from "../workflows/quotes"

/** Product handle to file name in the shop's `public/samples` folder. We made these pictures on a computer. */
export const SAMPLE_PICTURES: Record<string, string> = {
  "steel-casement-window": "casement-window",
  "window-frame-4x4": "window-frame",
  "square-bar-window-grill": "bar-grill",
  "ornamental-window-grill": "scroll-grill",
  "double-swing-gate": "double-gate",
  "steel-security-door": "security-door",
  "curtain-rod": "curtain-rod",
  "double-curtain-rod": "double-curtain-rod",
  "staircase-railing": "stair-railing",
  "shelf-bracket-pair": "shelf-brackets",
}
/** Products without a picture get one. So do those with an earlier sample or a borrowed Commons photo. */
export const needsSample = (thumbnail: string | null) => !thumbnail || /\/samples\/|(^|\.|\/)wikimedia\.org\//.test(thumbnail)
/** Takes off the photo credit that earlier demos added, now that the borrowed photo is gone. */
export const withoutCredit = (description: string | null) => description?.replace(/ Sample photo: .*$/s, "") ?? null

/**
 * Photos of people at work, by file name on Wikimedia Commons and in the order of WORKSHOPS. The script asks Commons
 * for the author and licence, uses a photo only if its licence is open, and writes the credit beside it.
 */
export const WORK_PHOTOS = [
  ["A fabricator welds metal plates together.jpg", "Aluminium welding.jpg"],
  ["Welder smoothing the surface of a gate.jpg", "Welder at work (Unsplash).jpg"],
  ["Welding window burglar proof 2.jpg"],
]

export const BUYERS = [
  { phone: "+254700000101", name: "Achieng Demo" },
  { phone: "+254700000102", name: "Kiprop Demo" },
  { phone: "+254700000103", name: "Wanjiru Demo" },
]

type SampleOrder = {
  buyer: number; handle: string; quantity: number; width?: number; height?: number
  /** Leave out to collect at the workshop. */
  deliver?: string
  steps: ("confirmed" | "preparing" | "ready_for_pickup" | "out_for_delivery" | "completed" | "cancelled")[]
  paid?: "part" | "full"
  review?: { rating: number; note: string }
  problem?: string
}

export const ORDERS: SampleOrder[] = [
  { buyer: 0, handle: "square-bar-window-grill", quantity: 4, width: 1200, height: 1200, deliver: "Kapsoya, near the primary school", steps: ["confirmed", "preparing", "out_for_delivery", "completed"], paid: "full", review: { rating: 5, note: "Straight bars and a clean finish. They came on the day they promised." } },
  { buyer: 1, handle: "steel-security-door", quantity: 1, steps: ["confirmed", "preparing", "ready_for_pickup", "completed"], paid: "full", review: { rating: 4, note: "Strong door. The lock was stiff for the first week." }, problem: "The lock is stiff and needs oil to turn." },
  { buyer: 2, handle: "steel-casement-window", quantity: 3, width: 1500, height: 1200, steps: ["confirmed", "preparing", "ready_for_pickup", "completed"], paid: "full", review: { rating: 5, note: "All three fitted the openings first time." } },
  { buyer: 0, handle: "window-frame-4x4", quantity: 2, deliver: "Elgon View, blue gate", steps: ["confirmed", "preparing", "out_for_delivery"], paid: "part" },
  { buyer: 1, handle: "curtain-rod", quantity: 3, width: 2400, steps: ["confirmed", "preparing", "ready_for_pickup"] },
  { buyer: 2, handle: "ornamental-window-grill", quantity: 2, width: 1500, height: 1200, steps: ["confirmed", "preparing"], paid: "part" },
  { buyer: 1, handle: "double-swing-gate", quantity: 1, width: 3600, height: 2100, deliver: "Langas, plot 14", steps: ["confirmed"] },
  { buyer: 0, handle: "shelf-bracket-pair", quantity: 6, steps: [] },
  { buyer: 2, handle: "staircase-railing", quantity: 1, width: 4500, deliver: "West Indies, second floor", steps: [] },
  { buyer: 1, handle: "double-curtain-rod", quantity: 2, width: 3000, steps: ["cancelled"] },
]

/** The double gate above, position 6 in ORDERS, shows how a design is talked over and agreed. */
export const SAMPLE_DESIGN: {
  order: string; picture: string; note: string
  messages: { from: "buyer" | "workshop" | "admin"; body: string }[]
  sheet: { work: string; materials: string; finish: string; extras: string; days: number; price_change: number; price_reason: string; deposit_required: number }
} = {
  order: "demo-6",
  picture: "double-gate",
  note: "Like the picture, with a sunflower in the middle of each leaf. Close the bottom half with sheet, so the dog stays in.",
  messages: [
    { from: "buyer", body: "Can the small door for people be on the left side?" },
    { from: "workshop", body: "Yes. We'll cut it into the left leaf, 900 mm wide. How high is the slope at the gate?" },
    { from: "buyer", body: "About 5 cm from one post to the other." },
    { from: "admin", body: "Thank you both. Please check the job sheet, and agree there before work starts." },
  ],
  sheet: {
    work: "Double swing gate, 3,600 x 2,100 mm. A sunflower in each leaf and sheet on the bottom half. A small door, 900 mm wide, in the left leaf.",
    materials: "40 x 40 mm square tube, 16 gauge. Sheet, 18 gauge.", finish: "Red oxide primer and two coats of black gloss",
    extras: "Installation: KES 5,000, paid after the work. The posts and the concrete are not included.",
    days: 14, price_change: 4500, price_reason: "Two sunflowers and the small door", deposit_required: 20_000,
  },
}

/** Work at the buyer's place, by position in ORDERS. The last one waits for the workshop, the middle one for the buyer. */
export const SAMPLE_SITE_JOBS: { order: string; kind: SiteKind; covers: string; site_address: string; price?: number; in_days?: number; note?: string; agreed?: true }[] = [
  { order: "demo-6", kind: "installation", covers: "Hang the gate on the new posts", site_address: "Langas, plot 14", price: 5000, in_days: 16, note: "Two people, in the morning. Please have power on site.", agreed: true },
  { order: "demo-2", kind: "repaint", covers: "Black gloss on all three windows, to match the grills", site_address: "West Indies, second floor", price: 3600, in_days: 5, note: "Primer and two coats. It takes one day." },
  { order: "demo-0", kind: "repair", covers: "One grill came loose from the wall on the left side", site_address: "Kapsoya, near the primary school" },
]

type SampleQuote = { workshop: number; lines: QuoteLine[]; days: number; message?: string }
export const QUOTE_REQUESTS: {
  buyer: number; category: string; item_type: string; description: string; width_mm: number; height_mm: number; quantity: number
  site_address: string; quotes: SampleQuote[]; accept?: number
}[] = [
  {
    buyer: 0, category: "gates", item_type: "Sliding gate", description: "Sliding gate on a rail for a sloping driveway, with a small door for people.",
    width_mm: 4200, height_mm: 2100, quantity: 1, site_address: "Elgon View, blue gate",
    quotes: [
      { workshop: 0, days: 14, lines: [{ kind: "material", label: "Tube, sheet and rail", amount: 52_000 }, { kind: "labour", label: "Making and fitting", amount: 24_000 }] },
      { workshop: 1, days: 10, message: "We can bring the rail first so your mason sets it in concrete.", lines: [{ kind: "material", label: "Tube and sheet", amount: 47_000 }, { kind: "labour", label: "Welding and fitting", amount: 21_000 }, { kind: "finishing", label: "Primer and gloss", amount: 5_500 }] },
    ],
  },
  {
    buyer: 2, category: "grills", item_type: "Balcony grill", description: "Grill to close in a balcony, with a door that opens from the inside.",
    width_mm: 3000, height_mm: 2400, quantity: 1, site_address: "West Indies, second floor", accept: 0,
    quotes: [{ workshop: 1, days: 8, lines: [{ kind: "material", label: "12 mm square bar", amount: 19_500 }, { kind: "labour", label: "Welding and fitting", amount: 12_500 }] }],
  },
  {
    buyer: 1, category: "railings", item_type: "Veranda railing", description: "Plain railing for a front veranda, to match black window grills.",
    width_mm: 6000, height_mm: 900, quantity: 1, site_address: "Langas, plot 14", quotes: [],
  },
]
