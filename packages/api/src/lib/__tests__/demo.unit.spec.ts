import { existsSync } from "fs"
import path from "path"
import { readCommons } from "../commons"
import { needsSample, SAMPLE_PICTURES, withoutCredit } from "../../scripts/demo-data"
import { PRODUCTS } from "../../scripts/seed-data"
import { DEMO_PUBLISHABLE_KEY, demoMode } from "../demo"

describe("demo", () => {
  it("is off unless it is switched on", () => {
    const before = process.env.DEMO_MODE
    delete process.env.DEMO_MODE
    expect(demoMode()).toBe(false)
    process.env.DEMO_MODE = "true"
    expect(demoMode()).toBe(true)
    process.env.DEMO_MODE = before ?? ""
  })
  it("has a key Medusa accepts as publishable", () => expect(DEMO_PUBLISHABLE_KEY).toMatch(/^pk_/))
})

describe("photos from Wikimedia Commons", () => {
  const page = (title: string, licence?: string, artist = '<a href="//x">Jane &amp; Co</a>') => ({
    title, imageinfo: [{ url: "https://upload/full.jpg", thumburl: "https://upload/960.jpg", extmetadata: { LicenseShortName: { value: licence }, Artist: { value: artist } } }],
  })
  it("keeps openly licensed photos, with a plain-text credit", () => {
    const photos = readCommons({ query: { pages: { 1: page("File:Gate.jpg", "CC BY-SA 4.0"), 2: page("File:Door.jpg", "Public domain", "") } } })
    expect(photos.get("Gate.jpg")).toEqual({ url: "https://upload/960.jpg", credit: "Jane & Co, CC BY-SA 4.0, via Wikimedia Commons" })
    expect(photos.get("Door.jpg")?.credit).toMatch("unknown author, Public domain")
  })
  it("leaves out missing photos and unclear or restricted licences", () => {
    const pages = { "-1": { title: "File:Gone.jpg" }, 1: page("File:A.jpg", "CC BY-NC 4.0"), 2: page("File:B.jpg", undefined), 3: page("File:C.jpg", "Fair use") }
    expect(readCommons({ query: { pages } }).size).toBe(0)
    expect(readCommons({}).size).toBe(0)
  })
})

describe("sample pictures", () => {
  it("has one for every sample product, and the shop holds the file", () => {
    for (const { handle } of PRODUCTS) {
      const file = path.join(__dirname, `../../../../../apps/storefront/public/samples/${SAMPLE_PICTURES[handle]}.jpg`)
      expect([handle, existsSync(file)]).toEqual([handle, true])
    }
  })
  it("replaces borrowed and missing pictures, and keeps uploaded ones", () => {
    expect(needsSample(null)).toBe(true)
    expect(needsSample("https://upload.wikimedia.org/a/960px-Gate.jpg")).toBe(true)
    expect(needsSample("https://shop.example/samples/gate.jpg")).toBe(true)
    expect(needsSample("https://files.example/static/123-gate.jpg")).toBe(false)
    expect(withoutCredit("A gate. Sample photo: Jane, CC BY 4.0, via Wikimedia Commons.")).toBe("A gate.")
    expect(withoutCredit("A gate.")).toBe("A gate.")
  })
})
