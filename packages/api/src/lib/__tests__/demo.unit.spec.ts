import { readCommons } from "../commons"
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
