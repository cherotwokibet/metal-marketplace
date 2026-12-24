import { needsAgreement, type OrderDraft } from "../basket"
import { answerSiteJob, askSiteJob, finishSiteJob, offerSiteJob, staffAnswerSiteJob } from "../schemas"
import {
  askableKinds, assertFinish, assertRepairPrice, jobsFor, jobsInQuote, offeredFor, offerStatus, warrantyAfter,
  type PricedLine, type ServiceRates,
} from "../site-work"

const service = (kind: string, rates: (number | null)[] = [300, 1200, 4500, null], is_active = true): ServiceRates =>
  ({ kind, is_active, note: null, rate_s: rates[0], rate_m: rates[1], rate_l: rates[2], rate_xl: rates[3] })
const line = (size_class: PricedLine["size_class"], quantity: number, services: PricedLine["services"]): PricedLine =>
  ({ title: `${size_class} item`, quantity, size_class, services })

describe("work chosen with an order", () => {
  it("costs the rate for each item's size, times how many", () => {
    const jobs = jobsFor([line("M", 2, ["installation"]), line("L", 1, ["installation"]), line("S", 9, [])], [service("installation")])
    expect(jobs).toEqual([{ kind: "installation", covers: "2 × M item, 1 × L item", price: 6900 }])
  })
  it("has no price when one of the sizes has no rate", () => {
    expect(jobsFor([line("M", 1, ["installation"]), line("XL", 1, ["installation"])], [service("installation")])[0].price).toBeNull()
  })
  it("keeps a rate of 0 as free, not as unknown", () => {
    expect(jobsFor([line("S", 3, ["installation"])], [service("installation", [0, null, null, null])])[0].price).toBe(0)
  })
  it("measures everything in one visit", () => {
    const jobs = jobsFor([line("L", 3, ["measuring"]), line("S", 2, ["measuring", "removal"])], [service("measuring", [500, null, null, null]), service("removal")])
    expect(jobs.map((j) => [j.kind, j.price])).toEqual([["measuring", 500], ["removal", 600]])
  })
  it("is refused when the workshop doesn't do it, or has stopped", () => {
    expect(() => jobsFor([line("S", 1, ["removal"])], [service("installation")])).toThrow("doesn't offer")
    expect(() => jobsFor([line("S", 1, ["removal"])], [service("removal", undefined, false)])).toThrow("doesn't offer")
  })
  it("shows only what is on offer, priced for the size", () => {
    expect(offeredFor([service("installation"), service("repair"), service("removal", undefined, false)], "L")).toEqual([{ kind: "installation", price: 4500, note: null }])
  })
  it("makes the size something to agree when we measure first", () => {
    const draft = (kind: string) => ({ kind: "catalogue", items: [], jobs: [{ kind, covers: "", price: 1 }] }) as unknown as OrderDraft
    expect(needsAgreement(draft("measuring"))).toBe(true)
    expect(needsAgreement(draft("installation"))).toBe(false)
  })
  it("is already paid for when a quote includes it", () => {
    expect(jobsInQuote([{ kind: "material", label: "Tube" }, { kind: "installation", label: "Fitting" }, { kind: "installation", label: "Rail" }]))
      .toEqual([{ kind: "installation", covers: "Fitting, Rail", price: 0 }])
  })
})

describe("asking later", () => {
  const offered = [service("installation"), service("servicing"), service("repaint", undefined, false)]
  it("always allows a repair once the buyer has the item", () => {
    expect(askableKinds("completed", [], [])).toEqual(["repair"])
    expect(askableKinds("completed", offered, [])).toEqual(["repair", "installation", "servicing"])
    expect(askableKinds("completed", offered, [], "courier")).toEqual(["repair"])
    expect(askableKinds("completed", offered, ["repair"], "courier")).toEqual([])
    expect(askableKinds("preparing", offered, [], "courier")).toEqual([])
  })
  it("allows fitting before that, and nothing on an unconfirmed or cancelled order", () => {
    expect(askableKinds("preparing", offered, [])).toEqual(["installation"])
    expect(askableKinds("placed", offered, [])).toEqual([])
    expect(askableKinds("cancelled", offered, [])).toEqual([])
  })
  it("takes one open request of each kind", () => {
    expect(askableKinds("completed", offered, ["repair"])).toEqual(["installation", "servicing"])
  })
})

describe("prices from the workshop", () => {
  it("go to the buyer, unless they agreed to the same one or it is free", () => {
    expect(offerStatus({ status: "asked", price: null }, 2000)).toBe("offered")
    expect(offerStatus({ status: "agreed", price: 2000 }, 2000)).toBe("agreed")
    expect(offerStatus({ status: "agreed", price: 2000 }, 2500)).toBe("offered")
    expect(offerStatus({ status: "agreed", price: 2000 }, 1500)).toBe("offered")
    expect(offerStatus({ status: "asked", price: null }, 0)).toBe("agreed")
    expect(() => offerStatus({ status: "done", price: 2000 }, 2000)).toThrow("already closed")
  })
  it("need a reason for a repair under warranty", () => {
    const now = new Date("2026-12-24T12:00:00Z")
    const check = (price: number, note: string | null, until: string | null) => () => assertRepairPrice("repair", price, note, until, now)
    expect(check(1000, null, "2027-01-10")).toThrow("still under warranty")
    expect(check(1000, "A car hit it", "2027-01-10")).not.toThrow()
    expect(check(0, null, "2027-01-10")).not.toThrow()
    expect(check(1000, null, "2026-12-01")).not.toThrow()
    expect(() => assertRepairPrice("repaint", 1000, null, "2027-01-10", now)).not.toThrow()
  })
})

describe("finishing", () => {
  const job = { kind: "installation", status: "agreed", price: 1200 } as const
  it("waits for the handover and the money", () => {
    expect(() => assertFinish(job, "completed", 1200)).not.toThrow()
    expect(() => assertFinish(job, "out_for_delivery", 1200)).toThrow("Hand the order over")
    expect(() => assertFinish(job, "completed", null)).toThrow("Record the KES 1,200")
    expect(() => assertFinish({ ...job, price: 0 }, "completed", null)).not.toThrow()
    expect(() => assertFinish({ ...job, status: "offered" }, "completed", 1200)).toThrow("hasn't agreed")
    expect(() => assertFinish({ ...job, status: "done" }, "completed", 1200)).toThrow("already done")
  })
  it("measures only before the item is made", () => {
    const visit = { ...job, kind: "measuring", price: 0 } as const
    expect(() => assertFinish(visit, "confirmed", null)).not.toThrow()
    expect(() => assertFinish(visit, "completed", null)).toThrow("before the item is made")
  })
  it("starts the warranty again after fitting, and never shortens it", () => {
    const now = new Date("2026-12-24T00:00:00Z")
    expect(warrantyAfter("installation", "2026-12-30", 30, now)).toEqual(new Date("2027-01-23T00:00:00Z"))
    expect(warrantyAfter("installation", "2027-06-01", 30, now)).toEqual(new Date("2027-06-01"))
    expect(warrantyAfter("repair", "2026-12-30", 30, now)).toEqual(new Date("2026-12-30"))
  })
})

describe("what people send", () => {
  it("is checked", () => {
    const ask = { kind: "repair", covers: "The lock is stuck", site_address: "Langas" }
    expect(askSiteJob.safeParse(ask).success).toBe(true)
    expect(askSiteJob.safeParse({ ...ask, wanted_on: "2020-01-01" }).success).toBe(false)
    expect(offerSiteJob.safeParse({ price: 0 }).success).toBe(true)
    expect(offerSiteJob.safeParse({ price: -1 }).success).toBe(false)
    expect(answerSiteJob.safeParse({ answer: "agreed" }).success).toBe(false)
    expect(answerSiteJob.safeParse({ answer: "agreed", price: 100 }).success).toBe(true)
    expect(staffAnswerSiteJob.safeParse({ answer: "agreed", price: 100 }).success).toBe(false)
    expect(finishSiteJob.safeParse({ photos: ["https://elsewhere.example/x.jpg"] }).success).toBe(false)
  })
})
