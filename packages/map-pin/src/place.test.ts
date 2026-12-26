import { describe, expect, it } from "bun:test"
import { inKenya, readPlace, shortLink, spotOf } from "./place"

const spot = { lat: 0.5204, lng: 35.2711 }

describe("reading a pasted place", () => {
  it.each([
    ["two numbers", "0.5204, 35.2711"],
    ["a WhatsApp location", "https://maps.google.com/?q=0.5204,35.2711"],
    ["a coded comma", "https://maps.google.com/maps?q=0.5204%2C35.2711&z=17&hl=en"],
    ["our own link", "https://www.google.com/maps/search/?api=1&query=0.5204,35.2711"],
    ["a dropped pin", "https://www.google.com/maps/search/0.5204,+35.2711?entry=tts"],
    ["a message around the link", "My gate is here https://maps.google.com/?q=0.5204,35.2711 call me"],
    ["Apple Maps", "https://maps.apple.com/?ll=0.5204,35.2711&q=Pin"],
    ["OpenStreetMap", "https://www.openstreetmap.org/?mlat=0.5204&mlon=35.2711#map=17/0.6/35.3"],
    ["a phone's geo link", "geo:0.5204,35.2711?z=17"],
  ])("knows %s", (_, text) => expect(readPlace(text)).toEqual(spot))

  it("takes the pin and not the middle of the screen", () =>
    expect(readPlace("https://www.google.com/maps/place/Shop/@0.6,35.3,15z/data=!3m1!4b1!4m6!3m5!1s0x0!8m2!3d0.5204!4d35.2711")).toEqual(spot))
  it("reads degrees, also south of the equator", () => {
    const at = readPlace(`1°17'11.0"S 36°49'02.0"E`)!
    expect(at.lat).toBeCloseTo(-1.28639, 4)
    expect(at.lng).toBeCloseTo(36.81722, 4)
  })
  it("finds nothing in words, a phone number or a short link", () => {
    for (const text of ["Langas, near the chief's camp", "0712 345 678", "https://maps.app.goo.gl/AbC123", ""]) expect(readPlace(text)).toBeNull()
  })
})

it("finds the short link in a message, and only Google's", () => {
  expect(shortLink("See https://maps.app.goo.gl/AbC-123?g_st=aw thanks")).toBe("https://maps.app.goo.gl/AbC-123")
  expect(shortLink("https://goo.gl/maps/xYz")).toBe("https://goo.gl/maps/xYz")
  expect(shortLink("https://maps.app.goo.gl.evil.com/x")).toBeNull()
})

it("keeps to Kenya and to whole pairs", () => {
  expect(inKenya(spot)).toBe(true)
  expect(inKenya({ lat: 51.5, lng: -0.1 })).toBe(false)
  expect(spotOf({ lat: 0, lng: 35 })).toEqual({ lat: 0, lng: 35 })
  expect(spotOf({ lat: 0.5, lng: null })).toBeNull()
})
