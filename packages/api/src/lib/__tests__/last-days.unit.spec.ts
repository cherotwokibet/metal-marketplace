import { lastDays } from "../last-days"

const now = Date.parse("2026-12-23T20:30:00Z")
const sum = (rows: { at: string | null; n: number }[], count = 3) => lastDays(rows, (r) => r.at, (r) => r.n, count, now)

describe("lastDays", () => {
  it("adds up each day and keeps quiet days as zero", () => {
    expect(sum([{ at: "2026-12-21T09:00:00Z", n: 5 }, { at: "2026-12-21T10:00:00Z", n: 2 }, { at: "2026-12-23T08:00:00Z", n: 1 }])).toEqual([
      { day: "2026-12-21", value: 7 }, { day: "2026-12-22", value: 0 }, { day: "2026-12-23", value: 1 },
    ])
  })
  it("puts late evening in UTC on the next day in Kenya", () => {
    expect(sum([{ at: "2026-12-21T21:30:00Z", n: 4 }])[1]).toEqual({ day: "2026-12-22", value: 4 })
  })
  it("leaves out rows with no date or outside the days", () => {
    expect(sum([{ at: null, n: 9 }, { at: "2026-12-01T09:00:00Z", n: 9 }]).every((d) => d.value === 0)).toBe(true)
  })
})
