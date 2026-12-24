import { describe, expect, it } from "bun:test"
import { PRODUCTS, CATEGORIES } from "../../../packages/api/src/scripts/seed-data"
import { readAs, search, type SearchItem } from "./search"

const items: SearchItem[] = PRODUCTS.map((p) => ({
  offer_id: p.handle, handle: p.handle, title: p.title, description: p.description, thumbnail: null,
  categories: CATEGORIES.filter((c) => c.handle === p.category), workshop: { id: "w", name: "Demo", handle: "demo", address: null },
  pricing: { mode: p.mode, rate: p.rate, min_charge: p.min_charge, min_width_mm: p.width?.[0] ?? null, max_width_mm: p.width?.[1] ?? null, min_height_mm: p.height?.[0] ?? null, max_height_mm: p.height?.[1] ?? null },
  size_class: p.size_class, lead_time_days: p.days, material: p.material, gauge: p.gauge, finish: p.finish,
}))
const run = (q: string) => search(items, q)
const found = (q: string) => run(q).items.map((h) => h.item.handle)
const GRILLS = ["ornamental-window-grill", "square-bar-window-grill"]
const WINDOWS = ["steel-casement-window", "window-frame-4x4"]

describe("words", () => {
  it.each([
    ["gate", "double-swing-gate"], ["GATES", "double-swing-gate"], ["security door", "steel-security-door"],
    ["stainless railing", "staircase-railing"], ["shelf brackets", "shelf-bracket-pair"], ["i want a door for my house", "steel-security-door"],
  ])("%s", (q, first) => expect(found(q)[0]).toBe(first))
  it("puts windows before window grills", () => expect(found("window").slice(0, 2).sort()).toEqual(WINDOWS))
  it("doesn't take a word in the workshop's name for the item", () => {
    const shop = items.map((i) => ({ ...i, workshop: { ...i.workshop, name: "Langas Gates and Grills" } }))
    expect(search(shop, "gate").items.map((h) => h.item.handle)).toEqual(["double-swing-gate"])
    expect(search(shop, "gates and grills").items.length).toBeLessThan(4)
  })
  it("says which word nothing matched", () => expect(run("aluminium window")).toMatchObject({ closest: "words", missing: ["aluminium"] }))
  it("finds things while they are being typed", () => {
    expect(found("gat")).toContain("double-swing-gate")
    expect(found("curt")).toContain("curtain-rod")
  })
})

describe("other names", () => {
  it.each([["burglar proof"], ["window grilles"], ["burglar bars"], ["security bars"]])("%s means grills", (q) => expect(found(q).sort()).toEqual(GRILLS))
  it.each([["madirisha", "steel-casement-window"], ["mlango wa chuma", "steel-security-door"], ["geti", "double-swing-gate"], ["fimbo ya pazia", "curtain-rod"], ["banister", "staircase-railing"], ["curtain pole", "curtain-rod"]])(
    "%s", (q, handle) => expect(found(q)).toContain(handle))
  it("offers doors, gates and grills for security", () => {
    expect(found("security")[0]).toBe("steel-security-door")
    expect(found("security")).toEqual(expect.arrayContaining([...GRILLS, "double-swing-gate"]))
  })
})

describe("spelling", () => {
  it.each([["curtan rod", "curtain-rod"], ["gaet", "double-swing-gate"], ["dor", "steel-security-door"], ["stainles raling", "staircase-railing"], ["windowgrill", "square-bar-window-grill"], ["madirsha", "steel-casement-window"]])(
    "%s", (q, handle) => expect(found(q)).toContain(handle))
  it("says what it changed", () => expect(run("curtan rod").corrected).toEqual([["curtan", "curtain"]]))
  it("leaves unknown words alone", () => {
    expect(run("chicken cage")).toMatchObject({ items: [], jobs: [], corrected: [] })
    expect(found("sofa")).toEqual([])
    expect(found("bed")).toEqual([])
  })
})

describe("size", () => {
  it.each([["4x4 ft", 1219, 1219], ["4 by 5", 1219, 1524], ["120 x 90", 1200, 900], ["1200x1500", 1200, 1500], ["1.2m x 1.5m", 1200, 1500], ["4ft x 5ft", 1219, 1524], ["4ftx5ft", 1219, 1524], ["120cmx90cm", 1200, 900], ["4'x5'", 1219, 1524], ["48\"x60\"", 1219, 1524], ["3m", 3000, null], ["6 ft high", null, 1829]])(
    "%s", (q, w, h) => expect(run(`window ${q}`).size).toMatchObject({ w, h }))
  it("prices each item at that size", () => {
    const { items: hits } = run("window grill 120 x 120 cm")
    expect(hits.find((h) => h.item.handle === "ornamental-window-grill")?.price).toBe(5890)
  })
  it("prices a length", () => expect(run("curtain rod 3m").items[0].price).toBe(1350))
  it("treats a 1200 mm frame as 4 ft", () => expect(run("window frame 4x4 ft").items[0]).toMatchObject({ item: { handle: "window-frame-4x4" }, price: 6800 }))
  it("leaves out what can't be made at that size", () => expect(found("window 5 x 5 ft")).not.toContain("window-frame-4x4"))
  it("doesn't take the thickness of the steel as a size", () => {
    expect(run("10 mm square bar grill").size).toBeNull()
    expect(found("10 mm square bar grill")).toEqual(["square-bar-window-grill"])
  })
})

describe("budget and time", () => {
  it.each([["under 5000", 5000], ["below ksh 5,000", 5000], ["less than 5k", 5000], ["chini ya 5000", 5000], ["5000 bob", 5000], ["max kes 20,000", 20000]])("%s", (q, b) => {
    expect(run(`grill ${q}`)).toMatchObject({ budget: b, size: null })
  })
  it("uses the price at the size asked for", () => expect(found("window grill 120x120 cm under 5000")).toEqual(["square-bar-window-grill"]))
  it("doesn't read a length or a time as money", () => {
    expect(run("rod under 10 ft").budget).toBeNull()
    expect(run("door within 5 days")).toMatchObject({ budget: null, days: 5 })
  })
  it("shows the closest items when nothing fits", () => {
    expect(run("gate under 1000")).toMatchObject({ closest: "limits", items: [{ item: { handle: "double-swing-gate" } }] })
  })
  it("sorts by what was asked", () => {
    expect(found("cheap window grill")[0]).toBe("square-bar-window-grill")
    expect(found("cheap window")[0]).toBe("square-bar-window-grill")
    expect(found("under 5000").length).toBeGreaterThan(3)
  })
  it("tells the buyer how it read the search", () => expect(readAs(run("cheap grill 4x4 under 6k within 1 week"))).toEqual(["Size 4 × 4 ft", "Up to KES\u00a06,000", "Ready in 7 days or less", "Lowest price first"]))
})

describe("beyond the shop", () => {
  it("offers a quote for custom jobs, with the nearest item", () => {
    const r = run("sliding gate")
    expect(r.jobs[0].job).toBe("sliding-gate")
    expect(r).toMatchObject({ closest: "words", items: [{ item: { handle: "double-swing-gate" } }] })
    expect(run("shade for my car parking").jobs[0]?.job).toBe("carport")
    expect(run("water tank stand").jobs[0].job).toBe("tank-stand")
  })
  it.each([["my orders", "/orders"], ["track my order", "/orders"], ["refund", "/refunds"], ["delivery to Langas", "/#paying"], ["how do I pay", "/#paying"], ["M-Pesa", "/#paying"], ["fundi near me", "/workshops"], ["repair", "/orders"], ["installation", "/orders"]])(
    "%s", (q, href) => expect(run(q).pages.map((p) => p.href)).toEqual([href]))
  it("shows the gate and the repairs page for a gate to repair", () => {
    expect(run("repair gate")).toMatchObject({ pages: [{ href: "/orders" }], items: [{ item: { handle: "double-swing-gate" } }] })
    expect(run("black gate").pages).toEqual([])
  })
  it("copes with nothing and with nonsense", () => {
    for (const q of ["", "   ", "???", "x", "((", "0x0", "a".repeat(5000)]) expect(run(q)).toHaveProperty("items")
    expect(found("")).toEqual([])
  })
})
