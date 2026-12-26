import { expandPlaceLink } from "../place-link"
import { askSiteJob, placeLink, placeOrder, quoteRequest, workshopAdmin, workshopSelf } from "../schemas"

/** Answers like the short-link hosts do: with an address to go to, and no page. */
const leads = (to: Record<string, string>) => {
  const asked: string[] = []
  const get = (async (url: string) => {
    asked.push(url)
    return new Response(null, to[url] ? { status: 302, headers: { location: to[url] } } : { status: 404 })
  }) as unknown as typeof fetch
  return { asked, get }
}
const short = "https://maps.app.goo.gl/AbC123"
const full = "https://www.google.com/maps/search/0.5204,+35.2711?entry=tts"

describe("short map links", () => {
  it("gives the full link without opening it", async () => {
    const { asked, get } = leads({ [short]: full })
    expect(await expandPlaceLink(short, get)).toBe(full)
    expect(asked).toEqual([short])
  })
  it("follows the old short links, and looks behind the cookie page", async () => {
    const old = "https://goo.gl/maps/xYz"
    const { get } = leads({ [old]: short, [short]: `https://consent.google.com/m?continue=${encodeURIComponent(full)}&gl=DE` })
    expect(await expandPlaceLink(old, get)).toBe(full)
  })
  it("never goes to another address", async () => {
    for (const bad of ["http://169.254.169.254/latest", "https://google.com.evil.test/maps", "https://evil.test/", "http://maps.app.goo.gl/x"]) {
      const { asked, get } = leads({ [short]: bad })
      await expect(expandPlaceLink(short, get)).rejects.toThrow("couldn't open that link")
      expect(asked).toEqual([short])
    }
  })
  it("stops when links go round in a circle, or the host is down", async () => {
    const { asked, get } = leads({ [short]: short })
    await expect(expandPlaceLink(short, get)).rejects.toThrow("couldn't open that link")
    expect(asked).toHaveLength(4)
    await expect(expandPlaceLink(short, (() => Promise.reject(new Error("down"))) as typeof fetch)).rejects.toThrow("couldn't open that link")
  })
  it("takes only Google's short links", () => {
    expect(placeLink.safeParse({ link: short }).success).toBe(true)
    for (const link of ["https://evil.test/a", "http://maps.app.goo.gl/a", "https://maps.app.goo.gl.evil.test/a", "https://goo.gl/other", "https://maps.app.goo.gl@evil.test/a"]) {
      expect(placeLink.safeParse({ link }).success).toBe(false)
    }
  })
})

describe("a pin with an address", () => {
  const quote = { buyer_name: "A", category: "gates", item_type: "Gate", description: "x", material: "Steel", site_address: "Langas" }
  const job = { kind: "repair", covers: "The lock is stuck", site_address: "Langas" }
  const order = (pin: object) => ({ key: "7b0c8f0e-5d0b-4a55-9d3a-0a6d0c1f2e3d", buyer_name: "A", lines: [{ offer_id: "o", quantity: 1 }], fulfilment: { method: "pickup", site_address: "Langas", ...pin } })
  const forms: [string, (pin: object) => { success: boolean }][] = [
    ["quote request", (pin) => quoteRequest.safeParse({ ...quote, ...pin })], ["repair", (pin) => askSiteJob.safeParse({ ...job, ...pin })],
    ["order", (pin) => placeOrder.safeParse(order(pin))], ["workshop's own details", (pin) => workshopSelf.safeParse(pin)], ["workshop check", (pin) => workshopAdmin.safeParse(pin)],
  ]
  it.each(forms)("is optional, whole and in Kenya: %s", (_, check) => {
    expect(check({}).success).toBe(true)
    expect(check({ lat: null, lng: null }).success).toBe(true)
    expect(check({ lat: 0.5204, lng: 35.2711 }).success).toBe(true)
    expect(check({ lat: 0.5204 }).success).toBe(false)
    expect(check({ lat: null, lng: 35.2711 }).success).toBe(false)
    expect(check({ lat: 51.5, lng: -0.1 }).success).toBe(false)
  })
  it("needs the written address on an order too", () => {
    expect(placeOrder.safeParse(order({ site_address: "", lat: 0.5204, lng: 35.2711 })).success).toBe(false)
    expect(placeOrder.safeParse(order({ site_address: null })).success).toBe(true)
  })
})
