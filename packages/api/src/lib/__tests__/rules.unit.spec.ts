import type { ZodType } from "zod"
import { plainIssue } from "../errors"
import { offerPricing, orderMessage, priceRequest, quoteRequest } from "../schemas"
import { sameCode, hashCode, sixDigitCode } from "../codes"
import { commissionAmount, invoiceMonth } from "../commission"
import { deliveryFee, largestSizeClass } from "../delivery"
import { matchWorkshops } from "../matching"
import { allowedMoves, assertMove, ORDER_STATUSES, type MoveContext } from "../order-status"
import { normalizeMpesaCode, paidTotal, paymentKind } from "../payments"
import { hideContacts, normalizeKenyanPhone } from "../phone"
import { unitPrice, type PricingRule } from "../pricing"
import { seal, unseal } from "../sealed"

const grill: PricingRule = {
  mode: "per_sqft", rate: 260, min_charge: 1500, min_width_mm: 300, max_width_mm: 3000, min_height_mm: 300, max_height_mm: 2400,
}

describe("size pricing", () => {
  it("charges by area in whole shillings", () => {
    // 1200 x 1200 mm is 15.5 sq ft; 15.5001 x 260 = 4030.03
    expect(unitPrice(grill, { width_mm: 1200, height_mm: 1200 })).toBe(4030)
  })
  it("applies the minimum charge to small pieces", () => {
    expect(unitPrice(grill, { width_mm: 300, height_mm: 300 })).toBe(1500)
  })
  it("accepts the exact limits and refuses anything past them", () => {
    expect(unitPrice(grill, { width_mm: 3000, height_mm: 2400 })).toBeGreaterThan(0)
    expect(() => unitPrice(grill, { width_mm: 3001, height_mm: 2400 })).toThrow("largest width is 3000 mm")
    expect(() => unitPrice(grill, { width_mm: 299, height_mm: 2400 })).toThrow("smallest width is 300 mm")
  })
  it("refuses missing, negative and fractional sizes", () => {
    for (const width_mm of [undefined, null, 0, -5, 12.5, NaN]) {
      expect(() => unitPrice(grill, { width_mm, height_mm: 1000 })).toThrow("Enter the width")
    }
  })
  it("charges rods by the metre and ignores height", () => {
    const rod = { ...grill, mode: "per_metre" as const, rate: 450, min_charge: 600, max_width_mm: 6000 }
    expect(unitPrice(rod, { width_mm: 2500 })).toBe(1125)
    expect(unitPrice(rod, { width_mm: 600 })).toBe(600)
  })
  it("uses the listed price for fixed items", () => {
    expect(unitPrice({ ...grill, mode: "fixed", rate: 6800, min_charge: 0 })).toBe(6800)
  })
})

describe("delivery", () => {
  const zone = { rate_s: 150, rate_m: 400, rate_l: 1200, rate_xl: null }
  it("is set by the biggest item", () => {
    expect(deliveryFee(zone, largestSizeClass(["S", "L", "M"]))).toBe(1200)
  })
  it("is left for staff when the area has no rate", () => expect(deliveryFee(zone, "XL")).toBeNull())
  it("keeps free delivery as zero", () => expect(deliveryFee({ ...zone, rate_s: 0 }, "S")).toBe(0))
})

describe("order status", () => {
  const base: MoveContext = {
    from: "placed", to: "confirmed", actor: "admin", method: "pickup", total: 1000, paid: 0, deposit_required: 0, delivery_fee_pending: false, agreement: "none",
  }
  const move = (c: Partial<MoveContext>) => () => assertMove({ ...base, ...c })
  it("never leaves completed or cancelled", () => {
    for (const to of ORDER_STATUSES) {
      expect(move({ from: "completed", to })).toThrow()
      expect(move({ from: "cancelled", to })).toThrow()
    }
  })
  it("can't skip the confirmation call", () => expect(move({ to: "preparing" })).toThrow("can't become"))
  it("only lets staff confirm", () => expect(move({ actor: "workshop" })).toThrow("Only marketplace staff"))
  it("only lets a buyer cancel before confirmation", () => {
    expect(move({ to: "cancelled", actor: "buyer" })).not.toThrow()
    expect(move({ from: "confirmed", to: "cancelled", actor: "buyer" })).toThrow("already confirmed")
  })
  it("keeps cancelling away from workshops", () =>
    expect(move({ from: "confirmed", to: "cancelled", actor: "workshop" })).toThrow("Ask marketplace staff"))
  it("waits for the deposit before preparing", () => {
    expect(move({ from: "confirmed", to: "preparing", deposit_required: 500, paid: 499 })).toThrow("Record the deposit")
    expect(move({ from: "confirmed", to: "preparing", deposit_required: 500, paid: 500 })).not.toThrow()
  })
  it("waits for the buyer to agree before preparing, whoever asks", () => {
    for (const actor of ["workshop", "admin"] as const) {
      const start = { from: "confirmed", to: "preparing", actor } as const
      expect(move({ ...start, agreement: "to_write" })).toThrow("Send the buyer a job sheet")
      for (const agreement of ["waiting", "changes"] as const) expect(move({ ...start, agreement })).toThrow("hasn't agreed")
      for (const agreement of ["none", "agreed"] as const) expect(move({ ...start, agreement })).not.toThrow()
    }
    // A change that is still open doesn't hold up work that has already been agreed and started.
    expect(move({ from: "preparing", to: "ready_for_pickup", agreement: "waiting" })).not.toThrow()
  })
  it("offers pickup or delivery, never both", () => {
    expect(allowedMoves("preparing", "pickup")).toEqual(["ready_for_pickup", "cancelled"])
    expect(allowedMoves("preparing", "delivery")).toEqual(["out_for_delivery", "cancelled"])
  })
  it("needs full payment before a courier leaves and before completing", () => {
    expect(move({ from: "preparing", to: "out_for_delivery", method: "courier", paid: 999 })).toThrow("before dispatch")
    expect(move({ from: "out_for_delivery", to: "completed", method: "delivery", paid: 999 })).toThrow("still due")
  })
  it("won't confirm while the delivery fee is open", () =>
    expect(move({ delivery_fee_pending: true })).toThrow("Set the delivery fee"))
  it("retries or cancels a failed delivery", () =>
    expect(allowedMoves("delivery_failed", "delivery")).toEqual(["out_for_delivery", "cancelled"]))
})

describe("money", () => {
  it("leaves voided payments out", () =>
    expect(paidTotal([{ amount: 500, voided_at: null }, { amount: 300, voided_at: new Date() }])).toBe(500))
  it("names payments", () => {
    expect(paymentKind(1000, 0, 1000)).toBe("full")
    expect(paymentKind(400, 0, 1000)).toBe("deposit")
    expect(paymentKind(600, 400, 1000)).toBe("balance")
  })
  it("matches the plan's gate example: 7% of 50,000 is 3,500", () => expect(commissionAmount(50_000, 700)).toBe(3500))
  it("books commission in the Nairobi month", () => {
    expect(invoiceMonth(new Date("2026-12-31T20:59:00Z"))).toBe("2026-12")
    expect(invoiceMonth(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01")
  })
  it("checks M-Pesa codes", () => {
    expect(normalizeMpesaCode(" sgh7x2k9qp ")).toBe("SGH7X2K9QP")
    expect(normalizeMpesaCode("SGH7")).toBeNull()
  })
})

describe("phones", () => {
  it("reads every common way of writing a number", () => {
    for (const n of ["0712345678", "+254712345678", "254 712 345 678", "712-345-678"]) {
      expect(normalizeKenyanPhone(n)).toBe("+254712345678")
    }
    expect(normalizeKenyanPhone("0112345678")).toBe("+254112345678")
  })
  it("refuses other numbers", () => {
    for (const n of ["", "0612345678", "071234567", "+44 7700 900123", "07123456789"]) expect(normalizeKenyanPhone(n)).toBeNull()
  })
  it("hides contacts but leaves sizes and prices", () => {
    expect(hideContacts("Call 0712 345 678 or me@x.co.ke")).not.toMatch(/\d{3}|@/)
    expect(hideContacts("The gate is 3600 x 2100 mm at KES 45,000")).toBe("The gate is 3600 x 2100 mm at KES 45,000")
  })
})

describe("codes and documents", () => {
  it("makes six digits", () => expect(sixDigitCode()).toMatch(/^\d{6}$/))
  it("compares safely", () => {
    expect(sameCode("123456", "123456")).toBe(true)
    expect(sameCode("12345", "123456")).toBe(false)
  })
  it("ties a hash to its phone", () => expect(hashCode("123456", "a", "s")).not.toBe(hashCode("123456", "b", "s")))
  it("encrypts documents and notices changes", () => {
    const sealed = seal(Buffer.from("ID 12345678"))
    expect(sealed.includes("12345678")).toBe(false)
    expect(unseal(sealed).toString()).toBe("ID 12345678")
    sealed[sealed.length - 1] ^= 1
    expect(() => unseal(sealed)).toThrow()
  })
})

describe("matching", () => {
  const at = (seller_id: string, lat: number, rating: number | null, categories = ["gates"]) => ({ seller_id, lat, lng: 35.27, rating, categories })
  const site = { category: "gates", lat: 0.51, lng: 35.27 }
  it("asks only workshops that make it, five at most", () => {
    const many = Array.from({ length: 8 }, (_, i) => at(`s${i}`, 0.51, 4))
    expect(matchWorkshops(site, [...many, at("rods", 0.51, 5, ["curtain-rods"])])).toHaveLength(5)
    expect(matchWorkshops(site, [at("rods", 0.51, 5, ["curtain-rods"])])).toEqual([])
  })
  it("prefers near and well rated", () => {
    expect(matchWorkshops(site, [at("far", 1.4, 4), at("near", 0.52, 4), at("poor", 0.52, 1)])).toEqual(["near", "poor", "far"])
  })
})

describe("what people read when a form is wrong", () => {
  const why = (schema: ZodType, body: unknown) => plainIssue(schema.safeParse(body).error!.issues[0])
  const line = { offer_id: "o", quantity: 1 }
  it("puts the library's messages in plain words and keeps ours", () => {
    expect(why(priceRequest, { method: "pickup", lines: [{ ...line, quantity: 0 }] })).toBe("Quantity can't be less than 1")
    expect(why(priceRequest, { method: "pickup", lines: [{ ...line, quantity: 5001 }] })).toBe("Quantity can't be more than 5000")
    expect(why(priceRequest, { method: "pickup", lines: [{ ...line, width_mm: "x" }] })).toBe("Check the width")
    expect(why(offerPricing, { mode: "fixed", rate: 0, size_class: "S", lead_time_days: 1 })).toBe("Rate: Enter a price above 0")
    expect(why(orderMessage, { body: " " })).toBe("Write a message or add a picture")
  })
  it("refuses a needed-by date that has passed", () => {
    const request = { buyer_name: "A", category: "gates", item_type: "Gate", description: "x", material: "Steel", site_address: "Langas" }
    expect(quoteRequest.safeParse({ ...request, needed_by: "2020-01-01" }).success).toBe(false)
    expect(quoteRequest.safeParse({ ...request, needed_by: "2099-01-01" }).success).toBe(true)
  })
})
