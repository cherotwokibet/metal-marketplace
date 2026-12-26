import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { randomUUID } from "crypto"
import jwt from "jsonwebtoken"
import seed from "../../src/scripts/seed"

jest.setTimeout(240_000)
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

// The start of an MP4 file is enough for the server to know it.
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom", "latin1"), Buffer.alloc(500, 7)])

type Headers = { headers: Record<string, string> }
type Any = any // responses are asserted field by field below

medusaIntegrationTestRunner({
  env: { SEED_DEMO: "true", SEED_DEMO_PASSWORD: "test-password", REDIS_URL: "" },
  testSuite: ({ api, getContainer }) => {
    let pub: Headers, admin: Headers & { id: string }, gates: Headers, windows: Headers, anchor: Headers
    let items: Any[], zones: Any[]

    const call = async (method: "get" | "post", url: string, headers: Headers, body: object = {}): Promise<Any> => {
      const res = await (method === "get" ? api.get(url, headers) : api.post(url, body, headers)).catch((e: Any) => e.response)
      return { status: res.status, ...res.data }
    }
    const ok = async (method: "get" | "post", url: string, headers: Headers, body: object = {}) => {
      const res = await call(method, url, headers, body)
      if (res.status >= 300) throw new Error(`${method} ${url}: ${res.status} ${res.message}`)
      return res
    }
    const signIn = async (phone: string): Promise<Headers> => {
      const { dev_code } = await ok("post", "/store/metal/phone/request", pub, { phone })
      const { token } = await ok("post", "/store/metal/phone/verify", pub, { phone, code: dev_code, name: "Test Buyer" })
      return { headers: { ...pub.headers, authorization: `Bearer ${token}` } }
    }
    const vendor = async (email: string): Promise<Headers> => {
      const { token } = await ok("post", "/auth/member/emailpass", pub, { email, password: "test-password" })
      const { data } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "seller", fields: ["id"], filters: { email } })
      return { headers: { authorization: `Bearer ${token}`, "x-seller-id": data[0].id } }
    }
    const staffUser = async (email: string): Promise<Headers & { id: string }> => {
      const container = getContainer()
      const user = await container.resolve(Modules.USER).createUsers({ email })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: "emailpass", entity_id: email }], app_metadata: { user_id: user.id },
      })
      const token = jwt.sign(
        { actor_id: user.id, actor_type: "user", auth_identity_id: identity.id, app_metadata: { user_id: user.id } },
        container.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig.http.jwtSecret as string
      )
      return { id: user.id, headers: { authorization: `Bearer ${token}` } }
    }
    const item = (handle: string) => items.find((i) => i.handle === handle)
    const place = (buyer: Headers, lines: object[], fulfilment: object = { method: "pickup" }, key = randomUUID()) =>
      call("post", "/store/metal/me/orders", buyer, { key, buyer_name: "Test Buyer", lines, fulfilment })
    const move = (who: "admin" | "vendor", headers: Headers, id: string, body: object) =>
      call("post", `/${who}/metal/orders/${id}/move`, headers, body)
    const pay = (headers: Headers, id: string, amount: number, extra: object = { method: "cash" }) =>
      call("post", `/vendor/metal/orders/${id}/payments`, headers, { amount, received_by: "Counter", ...extra })
    const sheet = (extra: object = {}) => ({
      work: "As in the pictures", materials: "Mild steel, 16 gauge", finish: "Black gloss", ready_by: "2099-01-31", files: [], ...extra,
    })
    const video = async (url: string, headers: Headers, data: Buffer): Promise<Any> => {
      const res = await api.post(url, data, { headers: { ...headers.headers, "content-type": "application/octet-stream" } }).catch((e: Any) => e.response)
      return { status: res.status, ...res.data }
    }
    const mine = async (buyer: Headers, id: string) => (await ok("get", `/store/metal/me/orders/${id}`, buyer)).order

    beforeAll(async () => {
      const container = getContainer()
      await seed({ container, args: [] })
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: [key] } = await query.graph({ entity: "api_key", fields: ["token"], filters: { title: "Storefront" } })
      pub = { headers: { "x-publishable-api-key": key.token } }
      admin = await staffUser("staff@test.invalid")
      gates = await vendor("gates@demo.invalid")
      windows = await vendor("windows@demo.invalid")
      anchor = await vendor("anchor@demo.invalid")
      items = (await ok("get", "/store/metal/items", pub)).items
      zones = (await ok("get", "/store/metal/zones", pub)).zones
    })

    it("lists the seeded catalogue with prices", () => {
      expect(items).toHaveLength(10)
      expect(item("window-frame-4x4").pricing).toMatchObject({ mode: "fixed", rate: 6800 })
    })

    it("lets a workshop sell a catalogue item once and change its price", async () => {
      const { addable } = await ok("get", "/vendor/metal/pricing", gates)
      const bracket = addable.find((a: Any) => a.title === "Shelf bracket, pair")
      const rule = { mode: "fixed", rate: 500, size_class: "S", lead_time_days: 1 }
      const { rule: saved } = await ok("post", "/vendor/metal/pricing", gates, { variant_id: bracket.variant_id, ...rule })
      expect(await call("post", "/vendor/metal/pricing", gates, { variant_id: bracket.variant_id, ...rule })).toMatchObject({ status: 400, message: "You already sell this item" })

      const rate = async () => (await ok("get", "/store/metal/items", pub)).items.filter((i: Any) => i.handle === "shelf-bracket-pair").map((i: Any) => i.pricing.rate).sort()
      expect(await rate()).toEqual([450, 500])
      await ok("post", `/vendor/metal/pricing/${saved.offer_id}`, gates, { ...rule, rate: 520 })
      expect(await rate()).toEqual([450, 520])
      expect((await call("post", `/vendor/metal/pricing/${saved.offer_id}`, gates, { ...rule, rate: 0 })).message).toMatch("above 0")
      expect((await call("post", `/vendor/metal/pricing/${saved.offer_id}`, windows, { ...rule, rate: 1 })).status).toBe(404)
    })

    it("prices on the server and ignores a price sent by the browser", async () => {
      const line = { offer_id: item("square-bar-window-grill").offer_id, quantity: 2, width_mm: 1200, height_mm: 1200, unit_price: 1 }
      const { workshops } = await ok("post", "/store/metal/price", pub, { lines: [line], method: "pickup" })
      expect(workshops[0].items_total).toBe(8060)
      const bad = await call("post", "/store/metal/price", pub, { lines: [{ ...line, width_mm: 9000 }], method: "pickup" })
      expect(bad).toMatchObject({ status: 400, message: "The largest width is 3000 mm" })
    })

    describe("phone sign-in", () => {
      it("refuses a wrong code, counts tries, and uses each code once", async () => {
        const phone = "0711000001"
        const { dev_code } = await ok("post", "/store/metal/phone/request", pub, { phone })
        const wrong = dev_code === "000000" ? "111111" : "000000"
        for (let i = 0; i < 5; i++) expect((await call("post", "/store/metal/phone/verify", pub, { phone, code: wrong })).status).toBe(400)
        expect((await call("post", "/store/metal/phone/verify", pub, { phone, code: dev_code })).message).toMatch("Too many wrong tries")
        const again = await ok("post", "/store/metal/phone/request", pub, { phone })
        await ok("post", "/store/metal/phone/verify", pub, { phone, code: again.dev_code })
        expect((await call("post", "/store/metal/phone/verify", pub, { phone, code: again.dev_code })).status).toBe(400)
      })
      it("limits codes per number", async () => {
        for (let i = 0; i < 3; i++) await ok("post", "/store/metal/phone/request", pub, { phone: "0711000002" })
        expect((await call("post", "/store/metal/phone/request", pub, { phone: "0711000002" })).message).toMatch("Too many codes")
      })
      it("needs a sign-in to order", async () => {
        expect((await place(pub, [{ offer_id: item("window-frame-4x4").offer_id, quantity: 1 }])).status).toBe(401)
      })
    })

    it("splits a basket by workshop, and a retry returns the same orders", async () => {
      const buyer = await signIn("0711000003")
      const lines = [
        { offer_id: item("window-frame-4x4").offer_id, quantity: 1 },
        { offer_id: item("square-bar-window-grill").offer_id, quantity: 1, width_mm: 1200, height_mm: 1200 },
      ]
      const town = zones.find((z) => z.name === "Eldoret town")
      const to = { method: "delivery", zone_id: town.id, site_address: "Kapsoya" }
      const key = randomUUID()
      const [first, second] = await Promise.all([place(buyer, lines, to, key), place(buyer, lines, to, key)])
      expect(first.orders.map((o: Any) => o.total).sort()).toEqual([4430, 7200])
      expect(second.orders.map((o: Any) => o.order_id).sort()).toEqual(first.orders.map((o: Any) => o.order_id).sort())
      expect((await ok("get", "/store/metal/me/orders", buyer)).orders).toHaveLength(2)
      // The same key from someone else is a new order, never a look at this one.
      const stranger = await signIn("0711000012")
      const theirs = await place(stranger, [lines[0]], { method: "pickup" }, key)
      expect(first.orders.map((o: Any) => o.order_id)).not.toContain(theirs.orders[0].order_id)
      const { order_id } = first.orders[0]
      expect((await call("get", `/store/metal/me/orders/${order_id}`, stranger)).status).toBe(404)
    })

    it("takes a pickup order from placed to completed, with the money and the code checked", async () => {
      const buyer = await signIn("0711000004")
      const { orders: [{ order_id: id }] } = await place(buyer, [{ offer_id: item("steel-security-door").offer_id, quantity: 1 }])

      expect((await ok("get", "/vendor/metal/orders", gates)).orders.some((o: Any) => o.order_id === id)).toBe(false)
      expect((await move("vendor", gates, id, { to: "confirmed" })).status).toBe(404)
      expect((await pay(gates, id, 100)).status).toBe(404)
      expect((await call("post", `/admin/metal/orders/${id}/payments`, admin, { amount: 100, method: "cash", received_by: "Counter" })).message).toMatch("Confirm the order")
      expect((await move("admin", admin, id, { to: "confirmed", note: "Called" })).status).toBe(200)
      expect((await call("post", `/store/metal/me/orders/${id}/cancel`, buyer, { reason: "Changed my mind" })).status).toBe(400)

      // Another workshop can neither see nor move it.
      expect((await call("get", `/vendor/metal/orders/${id}`, windows)).status).toBe(404)
      expect((await move("vendor", windows, id, { to: "preparing" })).status).toBe(404)

      await move("vendor", gates, id, { to: "preparing" })
      expect((await mine(buyer, id)).code).toBeNull()
      await move("vendor", gates, id, { to: "ready_for_pickup" })
      const { code } = await mine(buyer, id)
      expect(code).toMatch(/^\d{6}$/)
      expect((await ok("get", `/vendor/metal/orders/${id}`, gates)).order.code).toBeNull()

      expect((await move("vendor", gates, id, { to: "completed", code })).message).toMatch("still due")
      expect((await pay(gates, id, 16_501)).message).toMatch("Only KES 16,500")
      expect((await pay(gates, id, 16_500, { method: "mpesa_till", mpesa_code: "short" })).message).toMatch("M-Pesa code")
      expect((await pay(gates, id, 16_500, { method: "mpesa_till", mpesa_code: "SGH7X2K9QP" })).order.due).toBe(0)

      const wrong = code === "000000" ? "111111" : "000000"
      expect((await move("vendor", gates, id, { to: "completed", code: wrong })).message).toMatch("doesn't match")
      expect((await move("vendor", gates, id, { to: "completed", code })).order.status).toBe("completed")

      const { workshops } = await ok("get", "/admin/metal/commission", admin)
      expect(workshops.find((w: Any) => w.name === "Demo Gates and Grills")).toMatchObject({
        orders: 1, sales: 16_500, collected: { mpesa_till: 16_500, total: 16_500 }, commission: { due: 1650 },
      })
      const order = await getContainer().resolve(Modules.ORDER).retrieveOrder(id)
      expect(order.status).toBe("completed")
      expect((await move("admin", admin, id, { to: "cancelled", note: "x" })).status).toBe(400)

      // The same M-Pesa code can't pay for a second order.
      const { orders: [next] } = await place(buyer, [{ offer_id: item("steel-security-door").offer_id, quantity: 1 }])
      await move("admin", admin, next.order_id, { to: "confirmed" })
      expect((await pay(gates, next.order_id, 500, { method: "mpesa_till", mpesa_code: "SGH7X2K9QP" })).message).toMatch("already recorded")

      expect((await call("post", `/store/metal/me/orders/${id}/review`, buyer, { rating: 5, note: "Strong door" })).status).toBe(201)
      expect((await call("post", `/store/metal/me/orders/${id}/dispute`, buyer, { reason: "Lock sticks" })).status).toBe(201)
      const { disputes } = await ok("get", "/admin/metal/disputes", admin)
      expect((await ok("post", `/vendor/metal/disputes/${disputes[0].id}/reply`, gates, { workshop_reply: "We'll fix it" })).dispute.workshop_reply).toBeTruthy()
      expect((await ok("post", `/admin/metal/disputes/${disputes[0].id}/resolve`, admin, { resolution: "Lock replaced" })).dispute.status).toBe("resolved")
    })

    it("locks the code after five wrong tries until staff send a new one", async () => {
      const buyer = await signIn("0711000005")
      const { orders: [{ order_id: id }] } = await place(buyer, [{ offer_id: item("shelf-bracket-pair").offer_id, quantity: 1 }])
      await move("admin", admin, id, { to: "confirmed" })
      await move("vendor", anchor, id, { to: "preparing" })
      await move("vendor", anchor, id, { to: "ready_for_pickup" })
      await pay(anchor, id, 450, { method: "counter" })
      const { code } = await mine(buyer, id)
      const wrong = code === "000000" ? "111111" : "000000"
      for (let i = 0; i < 5; i++) await move("vendor", anchor, id, { to: "completed", code: wrong })
      expect((await move("vendor", anchor, id, { to: "completed", code })).message).toMatch("Too many wrong codes")
      await ok("post", `/admin/metal/orders/${id}/new-code`, admin)
      const fresh = (await mine(buyer, id)).code
      expect((await move("vendor", anchor, id, { to: "completed", code: fresh })).order.status).toBe("completed")
    })

    it("handles a refused delivery, then a second try", async () => {
      const buyer = await signIn("0711000006")
      const town = zones.find((z) => z.name === "Eldoret town")
      const { orders: [{ order_id: id }] } = await place(
        buyer, [{ offer_id: item("window-frame-4x4").offer_id, quantity: 1 }], { method: "delivery", zone_id: town.id, site_address: "West Indies" }
      )
      await move("admin", admin, id, { to: "confirmed" })
      await move("vendor", anchor, id, { to: "preparing" })
      expect((await move("vendor", anchor, id, { to: "out_for_delivery" })).message).toMatch("rider")
      expect((await move("vendor", anchor, id, { to: "out_for_delivery", rider_name: "Rider", rider_phone: "zzz" })).message).toMatch("mobile number")
      const rider = { rider_name: "Rider", rider_phone: "0700000009" }
      await move("vendor", anchor, id, { to: "out_for_delivery", ...rider })
      expect((await move("vendor", anchor, id, { to: "delivery_failed", note: "Not home" })).order.status).toBe("delivery_failed")
      expect((await ok("get", `/admin/metal/orders/${id}`, admin)).buyer.refusals).toBe(1)
      expect((await move("vendor", anchor, id, { to: "out_for_delivery", ...rider })).order.status).toBe("out_for_delivery")
    })

    it("makes staff price an odd delivery, and takes courier money first", async () => {
      const buyer = await signIn("0711000007")
      const other = zones.find((z) => z.kind === "courier")
      const { orders: [{ order_id: id }] } = await place(
        buyer, [{ offer_id: item("steel-security-door").offer_id, quantity: 1 }], { method: "courier", zone_id: other.id, site_address: "Kitale" }
      )
      expect((await move("admin", admin, id, { to: "confirmed" })).message).toMatch("Set the delivery fee")
      expect((await move("admin", admin, id, { to: "confirmed", delivery_fee: 5000 })).order.total).toBe(21_500)
      const order = await getContainer().resolve(Modules.ORDER).retrieveOrder(id, { select: ["total"], relations: ["shipping_methods"] })
      expect(Number(order.total)).toBe(21_500)
      await move("vendor", gates, id, { to: "preparing" })
      const send = { to: "out_for_delivery", rider_name: "Courier", rider_phone: "WB123" }
      expect((await move("vendor", gates, id, send)).message).toMatch("paid in full before dispatch")
      await pay(gates, id, 21_500)
      expect((await move("vendor", gates, id, send)).order.status).toBe("out_for_delivery")
    })

    it("holds new workshops to their trial limit", async () => {
      const buyer = await signIn("0711000008")
      const res = await place(buyer, [{ offer_id: item("steel-security-door").offer_id, quantity: 10 }])
      expect(res.message).toMatch("orders up to KES 100,000")
      // A quote over the limit is stopped when it is sent, not when the buyer tries to accept it.
      const { request } = await ok("post", "/store/metal/me/quote-requests", buyer, {
        buyer_name: "Test Buyer", category: "gates", item_type: "Gate", description: "Plain gate", material: "Mild steel", site_address: "Langas",
      })
      const quote = (amount: number) => call("post", `/vendor/metal/quote-requests/${request.id}/quote`, gates, { lines: [{ kind: "material", label: "Steel", amount }], lead_time_days: 5, size_class: "L" })
      expect(await quote(100_001)).toMatchObject({ message: "New workshops can take orders up to KES 100,000. Call our office to raise your limit." })
      expect((await quote(100_000)).status).toBeLessThan(300)
    })

    it("runs a custom job from request to deposit, and one quote makes one order", async () => {
      const buyer = await signIn("0711000009")
      const other = await signIn("0711000010")
      const { files: [file] } = await ok("post", "/store/metal/me/uploads", buyer, { files: [{ name: "sketch.png", data: PNG }] })
      const { request, workshops_asked } = await ok("post", "/store/metal/me/quote-requests", buyer, {
        buyer_name: "Test Buyer", category: "gates", item_type: "Sliding gate", description: "4 m sliding gate. Call 0712345678", finish: "Black, 0712 345 678",
        width_mm: 4000, height_mm: 2100, material: "Mild steel", site_address: "Elgon View", photos: [file.url],
      })
      expect(workshops_asked).toBe(3)

      const quote = (amount: number) => ({
        lines: [{ kind: "material", label: "Steel", amount }, { kind: "labour", label: "Welding", amount: 15_000 }],
        lead_time_days: 10, size_class: "L", deposit_percent: 50,
      })
      for (const [who, amount] of [[gates, 35_000], [windows, 40_000], [anchor, 45_000]] as const) {
        await ok("post", `/vendor/metal/quote-requests/${request.id}/quote`, who, quote(amount))
      }
      const seen = (await ok("get", "/vendor/metal/quote-requests", gates)).requests.find((r: Any) => r.id === request.id)
      expect(seen).toMatchObject({ buyer_phone: null, buyer_name: "Test" })
      expect(JSON.stringify(seen)).not.toMatch(/0712/)
      await ok("post", `/vendor/metal/quote-requests/${request.id}/messages`, gates, { body: "Call me on 0722 000 111" })
      const view = (await ok("get", `/store/metal/me/quote-requests/${request.id}`, buyer)).request
      expect(view.workshops).toHaveLength(3)
      expect(JSON.stringify(view)).not.toMatch(/0722/)
      expect((await call("get", `/store/metal/me/quote-requests/${request.id}`, other)).status).toBe(404)

      const [a, b] = [gates, windows].map((h) => view.workshops.find((w: Any) => w.seller_id === h.headers["x-seller-id"]).quote)
      const accept = (q: Any, who = buyer) => call("post", `/store/metal/me/quotes/${q.id}/accept`, who, { fulfilment: { method: "pickup" }, seen_at: q.updated_at })
      expect((await accept(a, other)).status).toBe(404)
      // A price that changed after the buyer opened the page can't be accepted unseen.
      const old = { ...a, updated_at: new Date(+new Date(a.updated_at) - 1000).toISOString() }
      expect((await accept(old)).message).toMatch("just changed this quote")
      const results = await Promise.all([accept(a), accept(b)])
      expect(results.filter((r) => r.status === 201)).toHaveLength(1)
      const won = results.findIndex((r) => r.status === 201)
      const [winner, loser] = won === 0 ? [gates, windows] : [windows, gates]
      const { order_id: id } = results[won]

      const mineNow = (await ok("get", "/store/metal/me/orders", buyer)).orders
      expect(mineNow).toHaveLength(1)
      const total = won === 0 ? 50_000 : 55_000
      expect(mineNow[0]).toMatchObject({ seller_id: winner.headers["x-seller-id"], kind: "custom", total, deposit_required: total / 2 })
      expect((await call("get", `/vendor/metal/orders/${id}`, loser)).status).toBe(404)

      await move("admin", admin, id, { to: "confirmed" })
      // The request's own words and sketch come along, and the agreed terms are written down before the deposit.
      const custom = (await ok("get", `/vendor/metal/orders/${id}`, winner)).order
      expect(custom.agreement).toBe("to_write")
      expect(custom.items[0].metadata).toMatchObject({ design_note: expect.stringContaining("4 m sliding gate"), design_files: [file.url] })
      expect((await move("vendor", winner, id, { to: "preparing" })).message).toMatch("Send the buyer a job sheet")
      const { order: { job_sheets: [terms] } } = await ok("post", `/vendor/metal/orders/${id}/job-sheet`, winner, sheet({ deposit_required: total / 2 }))
      await ok("post", `/store/metal/me/orders/${id}/job-sheet`, buyer, { sheet_id: terms.id, answer: "agreed" })
      expect((await move("vendor", winner, id, { to: "preparing" })).message).toMatch("Record the deposit first")
      await pay(winner, id, total / 2)
      await move("vendor", winner, id, { to: "preparing" })
      const { order } = await ok("get", `/vendor/metal/orders/${id}`, winner)
      const step = order.milestones.find((m: Any) => m.name === "Cutting")
      expect((await call("post", `/vendor/metal/milestones/${step.id}`, winner, { photos: [] })).message).toMatch("photo")
      expect((await call("post", `/vendor/metal/milestones/${step.id}`, winner, { photos: ["https://evil.example/x.png"] })).status).toBe(400)
      const later = order.milestones.find((m: Any) => m.name === "Finishing")
      expect((await move("vendor", winner, id, { to: "ready_for_pickup" })).message).toMatch('progress photos for "Cutting"')
      expect((await call("post", `/vendor/metal/milestones/${order.milestones[0].id}`, winner, { photos: [file.url] })).message).toMatch("deposit is recorded")
      expect((await call("post", `/vendor/metal/milestones/${later.id}`, winner, { photos: [file.url] })).message).toMatch('Finish "Cutting" first')
      const { files: [progress] } = await ok("post", "/vendor/metal/uploads", winner, { files: [{ name: "cut.png", data: PNG }] })
      expect((await ok("post", `/vendor/metal/milestones/${step.id}`, winner, { photos: [progress.url] })).milestone.done_at).toBeTruthy()
      for (const name of ["Welding", "Finishing"]) {
        await ok("post", `/vendor/metal/milestones/${order.milestones.find((m: Any) => m.name === name).id}`, winner, { photos: [progress.url] })
      }
      const ready = (await move("vendor", winner, id, { to: "ready_for_pickup" })).order
      expect(ready.milestones.every((m: Any) => m.done_at)).toBe(true)
      // The refund page asks buyers to report a wrong item before they give the code.
      expect((await call("post", `/store/metal/me/orders/${id}/dispute`, buyer, { reason: "Wrong width" })).status).toBe(201)
    })

    it("takes a design with an order, talks it over, and starts only when the buyer has agreed", async () => {
      const buyer = await signIn("0711000030")
      const stranger = await signIn("0711000031")
      const { files: [picture] } = await ok("post", "/store/metal/me/uploads", buyer, { files: [{ name: "gate.png", data: PNG }] })
      const { file: clip } = await video("/store/metal/me/uploads/video", buyer, MP4)
      expect(clip.url).toMatch(/\.mp4$/)
      const served = await api.get(new URL(clip.url).pathname, { responseType: "arraybuffer" })
      expect(Buffer.from(served.data).equals(MP4)).toBe(true)
      expect((await video("/store/metal/me/uploads/video", buyer, Buffer.from("<script>alert(1)</script>"))).message).toMatch("MP4, MOV or WebM")
      expect((await video("/store/metal/me/uploads/video", pub, MP4)).status).toBe(401)

      const line = { offer_id: item("steel-security-door").offer_id, quantity: 1 }
      const own = { ...line, design_note: "Sunflower pattern, like the video", design_files: [picture.url, clip.url] }
      expect((await place(buyer, [{ ...own, design_files: ["https://evil.example/x.mp4"] }])).status).toBe(400)
      const { orders: [{ order_id: id }] } = await place(buyer, [own])
      const say = (who: string, headers: Headers, body: object) => call("post", `/${who}/orders/${id}/messages`, headers, body)

      // Before the call, the buyer and staff can talk. The workshop doesn't know about the order yet.
      expect((await say("store/metal/me", buyer, { body: "Can the lock be on the left?" })).status).toBe(201)
      expect((await say("store/metal/me", stranger, { body: "Hi" })).status).toBe(404)
      expect((await say("store/metal/me", buyer, { body: " " })).message).toMatch("Write a message")
      expect((await say("vendor/metal", gates, { body: "Hi" })).status).toBe(404)
      expect((await ok("get", "/admin/metal/summary", admin)).to_reply.map((o: Any) => o.order_id)).toContain(id)
      expect((await call("post", `/vendor/metal/orders/${id}/job-sheet`, gates, sheet())).status).toBe(404)

      await move("admin", admin, id, { to: "confirmed" })
      const seen = (await ok("get", `/vendor/metal/orders/${id}`, gates)).order
      expect(seen).toMatchObject({ agreement: "to_write", messages: [{ sender: "buyer", body: "Can the lock be on the left?" }] })
      expect(seen.waiting_since).toBeTruthy()
      expect(seen.items[0].metadata).toMatchObject({ design_note: own.design_note, design_files: own.design_files })
      expect((await ok("get", "/vendor/metal/summary", gates)).to_reply.map((o: Any) => o.order_id)).toContain(id)
      expect((await say("vendor/metal", windows, { body: "Hi" })).status).toBe(404)
      const { file: demo } = await video("/vendor/metal/uploads/video", gates, MP4)
      await ok("post", `/vendor/metal/orders/${id}/messages`, gates, { body: "Yes, see this one", files: [demo.url] })
      await ok("post", `/admin/metal/orders/${id}/messages`, admin, { body: "Agree it on the job sheet, please" })
      expect((await mine(buyer, id)).messages.map((m: Any) => m.sender)).toEqual(["buyer", "workshop", "admin"])
      expect((await video("/admin/metal/uploads/video", admin, MP4)).status).toBe(201)

      // Nobody starts early, not even staff.
      for (const [who, h] of [["vendor", gates], ["admin", admin]] as const) expect((await move(who, h, id, { to: "preparing" })).message).toMatch("job sheet first")
      const send = (extra: object, h = gates) => call("post", `/vendor/metal/orders/${id}/job-sheet`, h, sheet(extra))
      const answer = (sheet_id: string, body: object, h = buyer) => call("post", `/store/metal/me/orders/${id}/job-sheet`, h, { sheet_id, ...body })
      expect((await send({}, windows)).status).toBe(404)
      expect((await send({ price_change: 3000 })).message).toMatch("Say why the price changes")
      expect((await send({ price_change: 90_000, price_reason: "Gold" })).message).toMatch("orders up to KES 100,000")
      const first = (await send({ price_change: 3000, price_reason: "Sunflower pattern" })).order.job_sheets[0]
      expect((await move("vendor", gates, id, { to: "preparing" })).message).toMatch("hasn't agreed")
      expect((await answer(first.id, { answer: "agreed" }, stranger)).status).toBe(404)
      expect((await answer(first.id, { answer: "changes" })).message).toMatch("Say what should change")
      expect((await answer(first.id, { answer: "changes", note: "2,000 is fairer" })).order.agreement).toBe("changes")
      expect((await mine(buyer, id)).total).toBe(16_500)

      const second = (await send({ price_change: 2000, price_reason: "Sunflower pattern", deposit_required: 8000 })).order.job_sheets[0]
      expect(second).toMatchObject({ version: 2, total: 18_500, status: "sent" })
      // A yes counts only for the newest sheet, and only once.
      expect((await answer(first.id, { answer: "agreed" })).message).toMatch("newer job sheet")
      const answers = await Promise.all([answer(second.id, { answer: "agreed" }), answer(second.id, { answer: "agreed" })])
      expect(answers.map((r) => r.status).sort()).toEqual([200, 400])
      const agreed = await mine(buyer, id)
      expect(agreed).toMatchObject({ agreement: "agreed", items_total: 18_500, total: 18_500, deposit_required: 8000 })
      expect(agreed.items.map((i: Any) => [i.title, i.unit_price])).toContainEqual(["Extra work agreed", 2000])
      const platform = await getContainer().resolve(Modules.ORDER).retrieveOrder(id, { select: ["total"] })
      expect(Number(platform.total)).toBe(18_500)

      expect((await move("vendor", gates, id, { to: "preparing" })).message).toMatch("Record the deposit first")
      await pay(gates, id, 8000)
      expect((await move("vendor", gates, id, { to: "preparing" })).order.status).toBe("preparing")

      // A change during the work: staff can record the answer of a buyer they called, and must say how they got it.
      const third = (await send({ price_change: -500, price_reason: "Simpler hinges", deposit_required: 8000 })).order.job_sheets[0]
      const byPhone = (body: object) => call("post", `/admin/metal/orders/${id}/job-sheet`, admin, { sheet_id: third.id, answer: "agreed", ...body })
      expect((await byPhone({})).status).toBe(400)
      expect((await byPhone({ note: "Called the buyer at 10:00" })).order).toMatchObject({ total: 18_000, agreement: "agreed" })
      expect((await mine(buyer, id)).job_sheets.map((s: Any) => s.status)).toEqual(["agreed", "replaced", "replaced"])
      // A change nobody answers before the item is ready is off, and the agreed sheet is the one everyone sees.
      await send({ price_change: 5000, price_reason: "Heavier lock" })
      expect((await mine(buyer, id)).agreement).toBe("waiting")
      await move("vendor", gates, id, { to: "ready_for_pickup" })
      const left = await mine(buyer, id)
      expect(left).toMatchObject({ agreement: "agreed", total: 18_000 })
      expect(left.job_sheets.map((s: Any) => s.status)).toEqual(["replaced", "agreed", "replaced", "replaced"])
      expect((await send({})).message).toMatch("until the item is ready")
      const reduced = await getContainer().resolve(Modules.ORDER).retrieveOrder(id, { select: ["total"] })
      expect(Number(reduced.total)).toBe(18_000)
    })

    it("asks for a job sheet when pictures arrive after a plain order", async () => {
      const buyer = await signIn("0711000032")
      const { orders: [{ order_id: id }] } = await place(buyer, [{ offer_id: item("shelf-bracket-pair").offer_id, quantity: 1 }])
      const { files: [picture] } = await ok("post", "/store/metal/me/uploads", buyer, { files: [{ name: "a.png", data: PNG }] })
      await ok("post", `/store/metal/me/orders/${id}/messages`, buyer, { body: "When will it be ready?" })
      expect((await mine(buyer, id)).agreement).toBe("none")
      await ok("post", `/store/metal/me/orders/${id}/messages`, buyer, { files: [picture.url] })
      expect((await mine(buyer, id)).agreement).toBe("to_write")
    })

    describe("work at the buyer's place", () => {
      const site = (who: Headers, id: string, what: "offer" | "finish" | "cancel", body: object) => call("post", `/vendor/metal/site-jobs/${id}/${what}`, who, body)
      const answer = (who: Headers, id: string, body: object) => call("post", `/store/metal/me/site-jobs/${id}/answer`, who, body)
      const jobs = async (who: Headers, id: string) => (await mine(who, id)).site_jobs
      const picture = async (who: Headers) => (await ok("post", "/vendor/metal/uploads", who, { files: [{ name: "done.png", data: PNG }] })).files[0].url
      const deliverAndPay = async (buyer: Headers, who: Headers, id: string) => {
        await ok("post", `/vendor/metal/orders/${id}/move`, who, { to: "preparing" })
        await ok("post", `/vendor/metal/orders/${id}/move`, who, { to: "ready_for_pickup" })
        const { code, due } = await mine(buyer, id)
        await pay(who, id, due)
        await ok("post", `/vendor/metal/orders/${id}/move`, who, { to: "completed", code })
      }

      it("doesn't send a quote with installation to another town", async () => {
        const buyer = await signIn("0711000040")
        const { request } = await ok("post", "/store/metal/me/quote-requests", buyer, {
          buyer_name: "Far Buyer", category: "gates", item_type: "Gate", description: "Plain gate", material: "Steel", site_address: "Kitale", site_work: ["installation"],
        })
        await ok("post", `/vendor/metal/quote-requests/${request.id}/quote`, gates, {
          lines: [{ kind: "material", label: "Steel", amount: 30_000 }, { kind: "installation", label: "Fitting", amount: 5000 }], lead_time_days: 5, size_class: "L",
        })
        const view = (await ok("get", `/store/metal/me/quote-requests/${request.id}`, buyer)).request
        const quote = view.workshops.find((w: Any) => w.quote).quote
        const zone_id = zones.find((z) => z.kind === "courier").id
        const accept = (fulfilment: object) => call("post", `/store/metal/me/quotes/${quote.id}/accept`, buyer, { fulfilment, seen_at: quote.updated_at })
        expect((await accept({ method: "courier", zone_id, site_address: "Kitale" })).message).toMatch("another town")
        expect((await accept({ method: "pickup" })).status).toBe(201)
      })

      it("prices installation on the server, keeps it out of the order total, and takes the money when it is done", async () => {
        const buyer = await signIn("0711000031")
        const stranger = await signIn("0711000032")
        const door = { offer_id: item("steel-security-door").offer_id, quantity: 2, services: ["installation", "removal"] }
        const { workshops: [draft] } = await ok("post", "/store/metal/price", pub, { lines: [door], method: "pickup" })
        expect(draft).toMatchObject({ items_total: 33_000, jobs: [{ kind: "removal", price: 4000 }, { kind: "installation", price: 10_000 }] })
        expect(draft.items[0].offered.map((s: Any) => [s.kind, s.price])).toEqual([["removal", 2000], ["installation", 5000]])
        expect(item("steel-security-door").services.map((s: Any) => s.kind)).toEqual(["removal", "installation"])

        expect((await place(buyer, [door])).message).toMatch("address where the work will be done")
        const courier = zones.find((z) => z.kind === "courier")
        expect((await place(buyer, [door], { method: "courier", zone_id: courier.id, site_address: "Kitale" })).message).toMatch("another town")
        expect((await place(buyer, [{ ...door, services: ["measuring"] }], { method: "pickup", site_address: "Langas" })).message).toMatch("doesn't offer")
        const { orders: [{ order_id: id, total }] } = await place(buyer, [door], { method: "pickup", site_address: "Langas, plot 14" })
        expect(total).toBe(33_000)
        const [removal, fitting] = await jobs(buyer, id)
        expect(fitting).toMatchObject({ kind: "installation", status: "agreed", price: 10_000, site_address: "Langas, plot 14", covers: "2 × Steel security door" })

        // Like the order, the booking is out of the workshop's sight until staff confirm.
        const listed = async (who: Headers) => (await ok("get", "/vendor/metal/site-jobs", who)).jobs.filter((j: Any) => j.order_id === id)
        expect(await listed(gates)).toHaveLength(0)
        expect((await site(gates, fitting.id, "offer", { price: 1 })).status).toBe(404)
        await move("admin", admin, id, { to: "confirmed" })
        expect(await listed(gates)).toHaveLength(2)
        expect(await listed(windows)).toHaveLength(0)
        expect((await site(windows, fitting.id, "offer", { price: 1 })).status).toBe(404)

        // The same price only sets the day. Another price needs a new yes, and to the price the buyer saw.
        await ok("post", `/vendor/metal/site-jobs/${fitting.id}/offer`, gates, { price: 10_000, visit_on: "2099-01-05" })
        expect((await jobs(buyer, id))[1]).toMatchObject({ status: "agreed", visit_on: "2099-01-05" })
        await ok("post", `/vendor/metal/site-jobs/${fitting.id}/offer`, gates, { price: 12_000, visit_on: "2099-01-05", note: "The wall needs steel anchors" })
        expect((await jobs(buyer, id))[1].status).toBe("offered")
        expect((await answer(stranger, fitting.id, { answer: "agreed", price: 12_000 })).status).toBe(404)
        expect((await answer(buyer, fitting.id, { answer: "agreed", price: 10_000 })).message).toMatch("just changed this price")
        await ok("post", `/store/metal/me/site-jobs/${fitting.id}/answer`, buyer, { answer: "agreed", price: 12_000 })
        await ok("post", `/store/metal/me/site-jobs/${removal.id}/answer`, buyer, { answer: "cancelled", note: "My brother took it out" })

        const photos = [await picture(gates)]
        const payment = { method: "mpesa_till", mpesa_code: "SJB1X2K9QP", received_by: "Welder" }
        expect((await site(gates, fitting.id, "finish", { photos, payment })).message).toMatch("Hand the order over")
        await deliverAndPay(buyer, gates, id)
        const before = await mine(buyer, id)
        expect(before).toMatchObject({ status: "completed", due: 0, total: 33_000 })
        expect((await site(gates, fitting.id, "finish", { photos })).message).toMatch("Record the KES 12,000")
        expect((await site(gates, fitting.id, "finish", { photos: [], payment })).message).toMatch("photo of the finished work")
        await ok("post", `/vendor/metal/site-jobs/${fitting.id}/finish`, gates, { photos, payment })
        expect((await site(gates, fitting.id, "finish", { photos, payment })).message).toMatch("already done")

        const after = await mine(buyer, id)
        expect(after.site_jobs[1]).toMatchObject({ status: "done", payment: { amount: 12_000, mpesa_code: "SJB1X2K9QP" } })
        expect(after).toMatchObject({ total: 33_000, paid: 33_000, due: 0 })
        expect(+new Date(after.warranty_until)).toBeGreaterThan(+new Date(before.warranty_until))

        const { workshops } = await ok("get", "/admin/metal/commission", admin)
        const report = workshops.find((w: Any) => w.name === "Demo Gates and Grills")
        expect(report.site_jobs).toBe(1)
        const [entry] = await getContainer().resolve<Any>("paymentRecords").listCommissionEntries({ order_id: fitting.id })
        expect(entry).toMatchObject({ base_amount: 12_000, rate_bps: 700, amount: 840 })
      })

      it("takes a repair request after the handover, free under warranty, and one at a time", async () => {
        const buyer = await signIn("0711000033")
        const { orders: [{ order_id: id }] } = await place(buyer, [{ offer_id: item("steel-security-door").offer_id, quantity: 1 }])
        const ask = (who: Headers, body: object = {}) => call("post", `/store/metal/me/orders/${id}/site-jobs`, who, { kind: "repair", covers: "The lock is stuck", site_address: "Langas", ...body })
        expect((await ask(buyer)).message).toMatch("can't ask for this")
        await move("admin", admin, id, { to: "confirmed" })
        expect((await mine(buyer, id)).can_ask).toEqual(["removal", "installation"])
        await deliverAndPay(buyer, gates, id)
        expect((await mine(buyer, id)).can_ask).toEqual(["repair", "installation", "removal", "servicing"])
        expect((await ask(await signIn("0711000034"))).status).toBe(404)
        expect((await ask(buyer, { kind: "repaint" })).message).toMatch("can't ask for this")

        const both = await Promise.all([ask(buyer), ask(buyer)])
        expect(both.map((r) => r.status).sort()).toEqual([201, 400])
        const [job] = await jobs(buyer, id)
        expect(job).toMatchObject({ status: "asked", price: null, covers: "The lock is stuck" })
        expect((await ok("get", "/vendor/metal/summary", gates)).site_to_price.map((j: Any) => j.id)).toContain(job.id)
        expect((await ok("get", "/admin/metal/summary", admin)).site_waiting.map((j: Any) => j.id)).toContain(job.id)

        expect((await site(gates, job.id, "offer", { price: 800 })).message).toMatch("still under warranty")
        await ok("post", `/vendor/metal/site-jobs/${job.id}/offer`, gates, { price: 0, visit_on: "2099-02-01" })
        expect((await jobs(buyer, id))[0].status).toBe("agreed")
        await ok("post", `/vendor/metal/site-jobs/${job.id}/finish`, gates, { photos: [await picture(gates)], note: "New lock" })
        expect((await jobs(buyer, id))[0]).toMatchObject({ status: "done", payment: null })
        expect((await ask(buyer)).status).toBe(201)
      })

      it("agrees the size after measuring, and lets staff answer for a buyer or call work off with the order", async () => {
        const buyer = await signIn("0711000035")
        const line = { offer_id: item("window-frame-4x4").offer_id, quantity: 1, services: ["measuring", "installation"] }
        const { orders: [{ order_id: id }] } = await place(buyer, [line], { method: "pickup", site_address: "Huruma" })
        const [measuring, fitting] = await jobs(buyer, id)
        expect(measuring).toMatchObject({ kind: "measuring", price: 500, status: "agreed" })
        await move("admin", admin, id, { to: "confirmed" })
        expect((await move("vendor", anchor, id, { to: "preparing" })).message).toMatch("job sheet")
        await ok("post", `/vendor/metal/site-jobs/${measuring.id}/finish`, anchor, { photos: [], note: "1210 × 1195 mm", payment: { method: "cash", received_by: "Demo Owner" } })

        await ok("post", `/vendor/metal/site-jobs/${fitting.id}/offer`, anchor, { price: 1500 })
        expect((await call("post", `/admin/metal/site-jobs/${fitting.id}/answer`, admin, { answer: "agreed", price: 1500 })).message).toMatch("how the buyer told you")
        await ok("post", `/admin/metal/site-jobs/${fitting.id}/answer`, admin, { answer: "agreed", price: 1500, note: "On the phone" })
        expect((await jobs(buyer, id))[1]).toMatchObject({ status: "agreed", answered_by: "admin" })
        await ok("post", `/admin/metal/orders/${id}/move`, admin, { to: "cancelled", note: "The house was sold" })
        expect((await jobs(buyer, id)).map((j: Any) => j.status)).toEqual(["done", "cancelled"])
      })

      it("books installation that a quote already includes, at nothing extra", async () => {
        const buyer = await signIn("0711000036")
        const { request } = await ok("post", "/store/metal/me/quote-requests", buyer, {
          buyer_name: "Test Buyer", category: "gates", item_type: "Gate", description: "Plain gate", material: "Mild steel", site_address: "Pioneer", site_work: ["installation"],
        })
        expect((await ok("get", "/vendor/metal/quote-requests", gates)).requests.find((r: Any) => r.id === request.id).site_work).toEqual(["installation"])
        const { quote } = await ok("post", `/vendor/metal/quote-requests/${request.id}/quote`, gates, {
          lines: [{ kind: "material", label: "Steel", amount: 20_000 }, { kind: "installation", label: "Hanging the gate", amount: 4000 }], lead_time_days: 5, size_class: "L",
        })
        const { order_id: id } = await ok("post", `/store/metal/me/quotes/${quote.id}/accept`, buyer, { fulfilment: { method: "pickup" }, seen_at: quote.updated_at })
        const order = await mine(buyer, id)
        expect(order.total).toBe(24_000)
        expect(order.site_jobs).toMatchObject([{ kind: "installation", price: 0, status: "agreed", covers: "Hanging the gate", site_address: "Pioneer" }])
      })

      it("lets a workshop set its own rates", async () => {
        const save = (body: object) => call("post", "/vendor/metal/site-services", windows, { kind: "removal", is_active: true, ...body })
        expect((await save({ rate_s: 100 })).status).toBe(200)
        expect((await save({ rate_s: 150, is_active: false })).status).toBe(200)
        const { services } = await ok("get", "/vendor/metal/site-services", windows)
        expect(services.filter((s: Any) => s.kind === "removal")).toMatchObject([{ rate_s: 150, rate_m: null, is_active: false }])
        expect((await save({ rate_s: -1 })).status).toBe(400)
      })
    })

    it("shows several pictures and videos of an item, the workshop's own first", async () => {
      const { files } = await ok("post", "/admin/metal/uploads", admin, { files: [{ name: "a.png", data: PNG }, { name: "b.png", data: PNG }] })
      const { file: clip } = await video("/admin/metal/uploads/video", admin, MP4)
      const [a, b] = files.map((f: Any) => f.url)
      const gate = item("double-swing-gate")
      const now = async (offer_id: string) => (await ok("get", "/store/metal/items", pub)).items.find((i: Any) => i.offer_id === offer_id)
      const save = (media: string[], h: Headers = admin) => call("post", `/admin/metal/item-media/${gate.product_id}`, h, { media })

      expect((await save([a], pub)).status).toBe(401)
      expect((await save(["https://evil.example/x.jpg"])).message).toMatch("Upload the picture first")
      expect((await save(Array(13).fill(a))).message).toMatch("12 pictures and videos")
      expect((await call("post", "/admin/metal/item-media/none", admin, { media: [] })).status).toBe(404)
      expect((await save([a, clip.url, b])).status).toBe(200)
      const listed = (await ok("get", "/admin/metal/item-media", admin)).items.find((i: Any) => i.product_id === gate.product_id)
      expect(listed.media).toEqual([a, b, clip.url])
      expect(await now(gate.offer_id)).toMatchObject({ thumbnail: a, images: [a, b], videos: [clip.url] })

      const seller = [gates, windows, anchor].find((h) => h.headers["x-seller-id"] === gate.workshop.id)!
      const other = [gates, windows, anchor].find((h) => h !== seller)!
      const { files: [own] } = await ok("post", "/vendor/metal/uploads", seller, { files: [{ name: "own.png", data: PNG }] })
      const url = `/vendor/metal/pricing/${gate.offer_id}/media`
      expect((await call("post", url, other, { media: [own.url] })).status).toBe(404)
      expect((await call("post", url, seller, { media: ["https://evil.example/x.jpg"] })).status).toBe(400)
      expect((await call("post", url, seller, { media: [own.url] })).status).toBe(200)
      expect(await now(gate.offer_id)).toMatchObject({ thumbnail: own.url, images: [own.url, a, b], videos: [clip.url] })
      // Taking one away works too.
      await ok("post", url, seller, { media: [] })
      expect((await save([b])).status).toBe(200)
      expect(await now(gate.offer_id)).toMatchObject({ thumbnail: b, images: [b], videos: [] })
    })

    it("takes a large quantity, up to a limit", async () => {
      const price = (quantity: number) => call("post", "/store/metal/price", pub, { lines: [{ offer_id: item("shelf-bracket-pair").offer_id, quantity }], method: "pickup" })
      expect((await price(5000)).workshops[0].items_total).toBe(2_250_000)
      expect((await price(5001)).status).toBe(400)
    })

    it("keeps an order from its workshop until staff confirm it, on every route", async () => {
      const buyer = await signIn("0711000020")
      const line = { offer_id: item("window-frame-4x4").offer_id, quantity: 1 }
      const { orders: [{ order_id: id }] } = await place(buyer, [line])
      expect((await call("get", `/vendor/metal/orders/${id}`, anchor)).status).toBe(404)
      for (const url of ["/vendor/orders", `/vendor/orders/${id}`, "/vendor/customers"]) expect([url, (await call("get", url, anchor)).status]).toEqual([url, 403])
      expect((await call("post", `/vendor/orders/${id}/cancel`, anchor)).status).toBe(403)
      expect((await call("post", `/admin/orders/${id}/cancel`, admin)).status).toBe(403)
      expect((await call("get", `/admin/orders/${id}`, admin)).status).toBe(200)
      // Cancelled before the call: the workshop never hears of it.
      await ok("post", `/store/metal/me/orders/${id}/cancel`, buyer, { reason: "Changed my mind" })
      expect(JSON.stringify(await ok("get", "/vendor/metal/orders", anchor))).not.toMatch(id)
      expect((await call("get", `/vendor/metal/orders/${id}`, anchor)).status).toBe(404)
    })

    it("carries the buyer's pin from the quote request to the work, and hides it until a workshop wins", async () => {
      const buyer = await signIn("0711000061")
      const pin = { lat: 0.5204, lng: 35.2711 }
      const { request } = await ok("post", "/store/metal/me/quote-requests", buyer, {
        buyer_name: "Pin Buyer", category: "gates", item_type: "Gate", description: "Plain gate", material: "Steel", site_address: "Kapsoya", site_work: ["installation"], ...pin,
      })
      const seen = async () => (await ok("get", "/vendor/metal/quote-requests", gates)).requests.find((r: Any) => r.id === request.id)
      expect(await seen()).toMatchObject({ site_address: "Kapsoya", lat: null, lng: null })
      await ok("post", `/vendor/metal/quote-requests/${request.id}/quote`, gates, {
        lines: [{ kind: "material", label: "Steel", amount: 30_000 }, { kind: "installation", label: "Fitting", amount: 5000 }], lead_time_days: 5, size_class: "L",
      })
      const view = (await ok("get", `/store/metal/me/quote-requests/${request.id}`, buyer)).request
      expect(view.lat).toBeCloseTo(pin.lat, 5)
      const quote = view.workshops.find((w: Any) => w.quote).quote
      const { order_id: id } = await ok("post", `/store/metal/me/quotes/${quote.id}/accept`, buyer, { fulfilment: { method: "pickup" }, seen_at: quote.updated_at })
      const order = await mine(buyer, id)
      expect(order.site_address).toBe("Kapsoya")
      for (const at of [order, order.site_jobs[0], await seen()]) {
        expect(at.lat).toBeCloseTo(pin.lat, 5)
        expect(at.lng).toBeCloseTo(pin.lng, 5)
      }
      const [half] = [await place(buyer, [{ offer_id: item("window-frame-4x4").offer_id, quantity: 1 }], { method: "pickup", lat: 0.52 })]
      expect(half).toMatchObject({ status: 400, message: "Fulfilment: Put the pin on the map again" })
      const stray = await place(buyer, [{ offer_id: item("window-frame-4x4").offer_id, quantity: 1 }], { method: "pickup", ...pin })
      expect(stray).toMatchObject({ status: 400, message: "Fulfilment: Type the address that goes with the pin" })
    })

    it("looks up only Google's short links, for people who are signed in", async () => {
      const buyer = await signIn("0711000062")
      const link = "https://example.com/maps"
      expect((await call("post", "/store/metal/me/place", pub, { link })).status).toBe(401)
      for (const [url, who] of [["/store/metal/me/place", buyer], ["/vendor/metal/place", gates], ["/admin/metal/place", admin]] as const) {
        expect(await call("post", url, who, { link })).toMatchObject({ status: 400, message: "Link: Paste a link from Google Maps" })
      }
    })

    it("lets a workshop put its own pin on the map", async () => {
      const { profile } = await ok("post", "/vendor/metal/profile", windows, { lat: 0.5312, lng: 35.2487 })
      expect(profile.lat).toBeCloseTo(0.5312, 5)
      expect((await call("post", "/vendor/metal/profile", windows, { lat: 0.5312 })).status).toBe(400)
    })

    it("verifies a workshop only when every check is in, and keeps documents encrypted", async () => {
      const seller = gates.headers["x-seller-id"]
      expect((await call("post", `/admin/metal/workshops/${seller}/verify`, admin)).message).toMatch("Still missing")
      await ok("post", `/admin/metal/workshops/${seller}`, admin, { owner_id_number: "12345678", kra_pin: "a123456789b", visit_date: "2026-12-20" })
      for (const kind of ["national_id", "permit"]) {
        await ok("post", `/admin/metal/workshops/${seller}/documents`, admin, { kind, files: [{ name: `${kind}.png`, data: PNG }] })
      }
      const { profile } = await ok("post", `/admin/metal/workshops/${seller}/verify`, admin)
      expect(profile.trial_order_limit).toBe(100_000)
      expect(profile.address).toBe("Sample address, Langas")
      expect((await call("get", `/admin/metal/workshops/${seller}/documents/0`, pub)).status).toBe(401)
      const file = await api.get(`/admin/metal/workshops/${seller}/documents/0`, { ...admin, responseType: "arraybuffer" })
      expect(Buffer.from(file.data).toString("base64")).toBe(PNG)
      const stored = await getContainer().resolve(Modules.FILE).getAsBuffer(profile.documents[0].file_id)
      expect(stored.includes(Buffer.from("PNG"))).toBe(false)
      expect(JSON.stringify(await ok("get", "/vendor/metal/profile", gates))).not.toMatch(/12345678|A123456789B/)
    })

    it("gives each staff role its own part of the work", async () => {
      const mate = await staffUser("mate@test.invalid")
      const status = async (method: "get" | "post", url: string, body?: object) => (await call(method, url, mate, body)).status
      // Nobody is named owner yet, so the panel works as it did before roles.
      expect((await ok("get", "/admin/metal/staff", mate)).me.role).toBe("owner")

      await ok("post", `/admin/metal/staff/${mate.id}`, admin, { role: "orders" })
      const list = await ok("get", "/admin/metal/staff", admin)
      expect(list.staff.map((x: Any) => [x.email, x.role, x.is_set]).sort()).toEqual([["mate@test.invalid", "orders", true], ["staff@test.invalid", "owner", true]])
      expect(list.changes).toHaveLength(2)

      const today = await ok("get", "/admin/metal/summary", mate)
      expect(today.me.role).toBe("orders")
      expect(today.orders_by_day).toHaveLength(30)
      expect(today.money.received).toBeLessThanOrEqual(today.money.expected)
      expect(Array.isArray(today.top_workshops)).toBe(true)
      expect(await status("get", "/admin/metal/orders")).toBe(200)
      expect(await status("get", "/admin/metal/commission")).toBe(400)
      expect(await status("post", "/admin/metal/zones", { name: "Free" })).toBe(400)
      expect((await call("post", "/admin/metal/zones", mate, { name: "Free" })).message).toMatch("Your role doesn't cover this")
      expect(await status("post", `/admin/metal/staff/${mate.id}`, { role: "owner" })).toBe(400)
      // The platform's own pages follow the same roles.
      expect(await status("get", "/admin/products")).toBe(200)
      expect(await status("post", "/admin/products", { title: "X" })).toBe(403)
      for (const url of ["/admin/users", "/admin/invites", "/admin/api-keys"]) expect(await status("get", url)).toBe(403)
      const seller = gates.headers["x-seller-id"]
      await ok("post", `/admin/metal/workshops/${seller}`, admin, { owner_id_number: "12345678" })
      expect(JSON.stringify(await ok("get", "/admin/metal/workshops", mate))).not.toMatch("12345678")
      expect(JSON.stringify(await ok("get", "/admin/metal/workshops", admin))).toMatch("12345678")

      await ok("post", `/admin/metal/staff/${mate.id}`, admin, { role: "accounts" })
      expect(await status("get", "/admin/metal/commission")).toBe(200)
      expect(await status("post", "/admin/metal/orders/none/move", { to: "confirmed" })).toBe(400)
      expect((await call("post", `/admin/metal/staff/${admin.id}`, admin, { role: "orders" })).message).toMatch("your own owner role")
      const removed = await api.delete(`/admin/users/${admin.id}`, admin).catch((e: Any) => e.response)
      expect(removed.data.message).toMatch("This person is an owner")
    })

    it("gives each person in a workshop their own part of the work", async () => {
      const home = await ok("get", "/vendor/metal/summary", gates)
      expect(home.counts.placed).toBeUndefined()
      expect(home.to_start).toEqual([])
      expect(home.sales_by_day).toHaveLength(30)
      expect(home.on_open_orders).toEqual({ expected: 0, received: 0 })
      const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION)
      await pg("seller_member").where({ seller_id: gates.headers["x-seller-id"] }).update({ is_owner: false, role_id: "role_seller_accounting" })
      expect((await call("get", "/vendor/metal/orders", gates)).status).toBe(200)
      expect((await call("post", "/vendor/metal/profile", gates, { address: "New" })).message).toMatch("Your role doesn't cover this")
      expect((await call("get", "/vendor/metal/quote-requests", gates)).status).toBe(400)
    })

    it("keeps staff and workshop routes closed to buyers", async () => {
      const buyer = await signIn("0711000011")
      for (const url of ["/admin/metal/orders", "/admin/metal/commission", "/vendor/metal/orders"]) {
        expect((await call("get", url, buyer)).status).toBe(401)
      }
    })
  },
})
