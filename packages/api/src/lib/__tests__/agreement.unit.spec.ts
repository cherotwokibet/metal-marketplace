import { agreementState, sheetTotals, worthAnAlert, type SheetStatus } from "../agreement"
import { needsAgreement, type OrderDraft } from "../basket"
import { readLimited, sniff, sniffVideo } from "../files"
import { jobSheet, orderMessage, sheetAnswer, staffSheetAnswer } from "../schemas"

const sheets = (...s: SheetStatus[]) => s.map((status, i) => ({ version: i + 1, status }))

describe("job sheets", () => {
  it("follow the newest sheet that still counts", () => {
    expect(agreementState(false, [])).toBe("none")
    expect(agreementState(true, [])).toBe("to_write")
    expect(agreementState(false, sheets("sent"))).toBe("waiting")
    expect(agreementState(true, sheets("replaced", "changes"))).toBe("changes")
    expect(agreementState(true, sheets("agreed"))).toBe("agreed")
    expect(agreementState(true, sheets("agreed", "sent"))).toBe("waiting")
    expect(agreementState(true, sheets("agreed", "sent").reverse())).toBe("waiting")
  })
  it("are needed for custom jobs and for items with a design", () => {
    const draft = (kind: OrderDraft["kind"], metadata = {}) => ({ kind, items: [{ metadata: {} }, { metadata }] }) as unknown as OrderDraft
    expect(needsAgreement(draft("catalogue"))).toBe(false)
    expect(needsAgreement(draft("custom"))).toBe(true)
    expect(needsAgreement(draft("catalogue", { design_note: "Flower pattern" }))).toBe(true)
    expect(needsAgreement(draft("catalogue", { design_files: ["x"] }))).toBe(true)
  })
  it("change the price only within what is possible", () => {
    const order = { items_total: 10_000, total: 11_200 }
    const totals = (price_change: number, deposit_required = 0, paid = 0) => () => sheetTotals(order, { price_change, deposit_required }, paid)
    expect(totals(2_500, 5_000)()).toEqual({ items_total: 12_500, total: 13_700, deposit_required: 5_000 })
    expect(totals(-1_000)()).toEqual({ items_total: 9_000, total: 10_200, deposit_required: 0 })
    expect(totals(-10_000)).toThrow("come down by less")
    expect(totals(-3_000, 0, 9_000)).toThrow("already paid KES 9,000")
    expect(totals(0, 11_201)).toThrow("deposit can't be more")
    expect(totals(0, 11_200)).not.toThrow()
  })
  it("ask for a reason, a date to come, and what should change", () => {
    const sheet = { work: "Gate", materials: "Tube", finish: "Black", ready_by: "2099-01-01" }
    expect(jobSheet.safeParse(sheet).success).toBe(true)
    expect(jobSheet.safeParse({ ...sheet, price_change: 500 }).success).toBe(false)
    expect(jobSheet.safeParse({ ...sheet, price_change: 500, price_reason: "Thicker bar" }).success).toBe(true)
    expect(jobSheet.safeParse({ ...sheet, ready_by: "2020-01-01" }).success).toBe(false)
    expect(sheetAnswer.safeParse({ sheet_id: "s", answer: "agreed" }).success).toBe(true)
    expect(sheetAnswer.safeParse({ sheet_id: "s", answer: "changes" }).success).toBe(false)
    expect(staffSheetAnswer.safeParse({ sheet_id: "s", answer: "agreed" }).success).toBe(false)
  })
})

describe("order messages", () => {
  it("need words or a file", () => {
    expect(orderMessage.safeParse({ body: "  " }).success).toBe(false)
    expect(orderMessage.safeParse({ body: "Hello" }).success).toBe(true)
  })
  it("send one alert for several in a row", () => {
    const now = new Date("2026-12-24T12:00:00Z")
    expect(worthAnAlert(undefined, "buyer", now)).toBe(true)
    expect(worthAnAlert({ sender: "buyer", created_at: "2026-12-24T11:50:00Z" }, "buyer", now)).toBe(false)
    expect(worthAnAlert({ sender: "buyer", created_at: "2026-12-24T10:50:00Z" }, "buyer", now)).toBe(true)
    expect(worthAnAlert({ sender: "workshop", created_at: "2026-12-24T11:59:00Z" }, "buyer", now)).toBe(true)
  })
})

describe("video files", () => {
  const box = (brand: string) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`, "latin1"), Buffer.alloc(40)])
  it("are known by their bytes", () => {
    expect(sniffVideo(box("isom"))?.ext).toBe("mp4")
    expect(sniffVideo(box("mp42"))?.ext).toBe("mp4")
    expect(sniffVideo(box("3gp4"))?.ext).toBe("mp4")
    expect(sniffVideo(box("qt  "))?.ext).toBe("mov")
    expect(sniffVideo(Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("....webm....")]))?.ext).toBe("webm")
  })
  it("are never a photo, sound, or a page in disguise", () => {
    for (const b of [box("heic"), box("avif"), box("M4A "), Buffer.from("<html>ftypisom</html>"), Buffer.alloc(0)]) expect(sniffVideo(b)).toBeNull()
    expect(sniff(box("isom"))).toBeNull()
  })
  it("stop at the limit without reading the rest", async () => {
    let read = 0
    const body = (async function* () { for (; read < 10; read++) yield Buffer.alloc(10) })()
    await expect(readLimited(body, 25)).rejects.toThrow("over 40 MB")
    expect(read).toBe(2)
  })
})
