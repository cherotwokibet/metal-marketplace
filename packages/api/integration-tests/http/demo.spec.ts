import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { DEMO_PUBLISHABLE_KEY } from "../../src/lib/demo"
import { services } from "../../src/lib/services"
import seed from "../../src/scripts/seed"
import seedDemo from "../../src/scripts/seed-demo"

jest.setTimeout(240_000)

medusaIntegrationTestRunner({
  env: { SEED_DEMO: "true", SEED_DEMO_PASSWORD: "test-password", DEMO_MODE: "true", REDIS_URL: "", NODE_ENV: "production", DOCUMENTS_KEY: "x".repeat(32), JWT_SECRET: "x".repeat(32), COOKIE_SECRET: "x".repeat(32) },
  testSuite: ({ api, getContainer }) => {
    it("fills the demo once, and its buyers can sign in without SMS", async () => {
      // The photos are optional, so the test never waits for the internet.
      jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"))
      await seed({ container: getContainer(), args: [] })
      await seedDemo({ container: getContainer(), args: [] })
      await seedDemo({ container: getContainer(), args: [] })

      const headers = { "x-publishable-api-key": DEMO_PUBLISHABLE_KEY }
      const phone = "0700000101"
      const { data: { dev_code } } = await api.post("/store/metal/phone/request", { phone }, { headers })
      const { data: { token } } = await api.post("/store/metal/phone/verify", { phone, code: dev_code }, { headers })
      const { data: { orders } } = await api.get("/store/metal/me/orders", { headers: { ...headers, authorization: `Bearer ${token}` } })
      expect(orders.map((o: { status: string }) => o.status).sort()).toEqual(["completed", "out_for_delivery", "placed"])

      // One order shows a design being talked over, once, with a job sheet that waits for its buyer.
      const { desk, site } = services(getContainer())
      const waiting = await desk.listJobSheets({ status: "sent" })
      expect(waiting).toHaveLength(1)
      expect(await desk.listOrderMessages({ order_id: waiting[0].order_id })).toHaveLength(4)
      // Three orders show work at the buyer's place, each at its own step.
      expect((await site.listSiteJobs({})).map((j) => j.status).sort()).toEqual(["agreed", "asked", "offered"])
      const { data: { workshops } } = await api.get("/store/metal/workshops", { headers })
      expect(workshops.filter((w: { rating: unknown }) => w.rating)).toHaveLength(2)
    })
  },
})
