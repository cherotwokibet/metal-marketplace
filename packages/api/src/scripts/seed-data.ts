import type { SiteKind } from "../lib/site-work"
import type { ZoneInput } from "../workflows/desk-admin"

export const CATEGORIES = [
  { name: "Windows", handle: "windows" },
  { name: "Doors", handle: "doors" },
  { name: "Gates", handle: "gates" },
  { name: "Window grills", handle: "grills" },
  { name: "Curtain rods", handle: "curtain-rods" },
  { name: "Railings", handle: "railings" },
  { name: "Brackets and accessories", handle: "accessories" },
  { name: "Carports, stairs and stands", handle: "structures" },
]

/** Placeholder rates. The client still has to set the real areas and prices. */
export const ZONES: ZoneInput[] = [
  { name: "Eldoret town", areas: "CBD, West Indies, Kapsoya", kind: "delivery", rate_s: 150, rate_m: 400, rate_l: 1200, rate_xl: null, is_active: true },
  { name: "Eldoret estates", areas: "Langas, Huruma, Pioneer, Elgon View, Annex", kind: "delivery", rate_s: 250, rate_m: 600, rate_l: 1800, rate_xl: null, is_active: true },
  { name: "Around Eldoret", areas: "Moiben Road, Ziwa Road, Kapseret, Turbo Road, up to 20 km", kind: "delivery", rate_s: 400, rate_m: 1000, rate_l: 3000, rate_xl: null, is_active: true },
  { name: "Other towns", areas: "By overnight courier. Large items get a truck quote.", kind: "courier", rate_s: 500, rate_m: 1500, rate_l: null, rate_xl: null, is_active: true },
]

/** Sample workshops for demos and tests. None of these are real businesses. */
export const WORKSHOPS = [
  {
    name: "Demo Anchor Workshop", email: "anchor@demo.invalid", owner: "Demo Owner", anchor: true, phone: "+254700000001", till: "000001",
    address: "Sample address, Eldoret", lat: 0.5143, lng: 35.2698, categories: CATEGORIES.map((c) => c.handle),
    description: "Sample anchor workshop. Replace it with the client's own shop.",
  },
  {
    name: "Demo Gates and Grills", email: "gates@demo.invalid", owner: "Demo Welder", anchor: false, phone: "+254700000002", till: "000002",
    address: "Sample address, Langas", lat: 0.4905, lng: 35.2551, categories: ["gates", "grills", "doors", "railings"],
    description: "Sample workshop for gates, grills, doors and railings.",
  },
  {
    name: "Demo Window Works", email: "windows@demo.invalid", owner: "Demo Fabricator", anchor: false, phone: "+254700000003", till: "000003",
    address: "Sample address, Huruma", lat: 0.5312, lng: 35.2487, categories: ["windows", "grills", "curtain-rods", "gates"],
    description: "Sample workshop for steel windows, grills and rods.",
  },
]

/** Made-up rates for work at the buyer's place, by workshop. Each real workshop sets its own. */
export const SITE_SERVICES: { workshop: number; kind: SiteKind; rates: [number | null, number | null, number | null, number | null]; note: string | null }[] = [
  { workshop: 0, kind: "measuring", rates: [500, null, null, null], note: "One visit in Eldoret." },
  { workshop: 0, kind: "removal", rates: [200, 500, 1500, null], note: "We leave the old one with you." },
  { workshop: 0, kind: "installation", rates: [300, 1200, 4500, null], note: "Fixing and touch-up paint. Mason's work isn't included." },
  { workshop: 0, kind: "repaint", rates: [null, null, null, null], note: "Rust brushed off, primer and two coats." },
  { workshop: 0, kind: "servicing", rates: [null, null, null, null], note: "Hinges, locks and rollers checked and oiled." },
  { workshop: 1, kind: "installation", rates: [400, 1500, 5000, null], note: "Welding or bolting in place, and touch-up paint." },
  { workshop: 1, kind: "removal", rates: [300, 600, 2000, null], note: null },
  { workshop: 1, kind: "servicing", rates: [null, null, null, null], note: "Gate hinges, rollers and locks." },
  { workshop: 2, kind: "measuring", rates: [400, null, null, null], note: null },
  { workshop: 2, kind: "installation", rates: [350, 1300, null, null], note: "Glass isn't included." },
  { workshop: 2, kind: "repaint", rates: [null, null, null, null], note: "Primer and two coats." },
]

type SeedProduct = {
  title: string; handle: string; category: string; workshop: number; description: string
  mode: "fixed" | "per_sqft" | "per_metre"; rate: number; min_charge: number
  width?: [number, number]; height?: [number, number]
  size_class: "S" | "M" | "L" | "XL"; days: number; material: string; gauge: string; finish: string
}

export const PRODUCTS: SeedProduct[] = [
  { title: "Steel casement window", handle: "steel-casement-window", category: "windows", workshop: 2, description: "Hinged steel window with a Z-section frame, ready for glass. Made to your opening.", mode: "per_sqft", rate: 480, min_charge: 3500, width: [450, 2400], height: [450, 1800], size_class: "M", days: 5, material: "Mild steel", gauge: "Z-section, 1.5 mm", finish: "Red oxide primer" },
  { title: "Standard window frame, 4 × 4 ft", handle: "window-frame-4x4", category: "windows", workshop: 0, description: "Standard 1200 × 1200 mm frame kept in stock.", mode: "fixed", rate: 6800, min_charge: 0, size_class: "M", days: 1, material: "Mild steel", gauge: "25 mm tube, 1.2 mm", finish: "Red oxide primer" },
  { title: "Square bar window grill", handle: "square-bar-window-grill", category: "grills", workshop: 1, description: "Burglar-proof grill in 10 mm square bar at 100 mm spacing.", mode: "per_sqft", rate: 260, min_charge: 1500, width: [300, 3000], height: [300, 2400], size_class: "M", days: 3, material: "Mild steel", gauge: "10 mm square bar", finish: "Black gloss paint" },
  { title: "Ornamental window grill", handle: "ornamental-window-grill", category: "grills", workshop: 2, description: "Scroll pattern grill for front windows.", mode: "per_sqft", rate: 380, min_charge: 2500, width: [300, 3000], height: [300, 2400], size_class: "M", days: 5, material: "Mild steel", gauge: "12 mm square bar", finish: "Black gloss paint" },
  { title: "Double swing gate", handle: "double-swing-gate", category: "gates", workshop: 1, description: "Two-leaf sheeted gate with a pedestrian door, hinges and lock.", mode: "per_sqft", rate: 650, min_charge: 28000, width: [2400, 4500], height: [1500, 2700], size_class: "L", days: 10, material: "Mild steel", gauge: "50 mm tube, 1.5 mm sheet", finish: "Primer and gloss paint" },
  { title: "Steel security door", handle: "steel-security-door", category: "doors", workshop: 1, description: "Single 900 × 2100 mm door with frame, three hinges and a mortise lock.", mode: "fixed", rate: 16500, min_charge: 0, size_class: "L", days: 4, material: "Mild steel", gauge: "1.5 mm sheet", finish: "Primer and gloss paint" },
  { title: "Curtain rod", handle: "curtain-rod", category: "curtain-rods", workshop: 0, description: "25 mm rod cut to length, with two brackets and end caps.", mode: "per_metre", rate: 450, min_charge: 600, width: [600, 6000], size_class: "S", days: 1, material: "Stainless steel", gauge: "25 mm, 0.8 mm", finish: "Polished" },
  { title: "Double curtain rod", handle: "double-curtain-rod", category: "curtain-rods", workshop: 2, description: "Front and back rods for curtains and sheers, with brackets.", mode: "per_metre", rate: 820, min_charge: 1200, width: [600, 6000], size_class: "S", days: 2, material: "Stainless steel", gauge: "25 mm and 19 mm", finish: "Polished" },
  { title: "Staircase railing", handle: "staircase-railing", category: "railings", workshop: 0, description: "900 mm high railing with a round handrail, priced per metre of run.", mode: "per_metre", rate: 5200, min_charge: 7500, width: [1000, 12000], size_class: "L", days: 7, material: "Stainless steel", gauge: "50 mm, 1.2 mm", finish: "Brushed" },
  { title: "Shelf bracket, pair", handle: "shelf-bracket-pair", category: "accessories", workshop: 0, description: "Two 250 mm brackets that hold up to 40 kg.", mode: "fixed", rate: 450, min_charge: 0, size_class: "S", days: 1, material: "Mild steel", gauge: "25 × 3 mm flat bar", finish: "Black powder coat" },
]
