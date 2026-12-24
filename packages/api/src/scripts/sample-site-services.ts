import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { services } from "../lib/services"
import { saveSiteServiceWorkflow } from "../workflows/site-jobs"
import { SITE_SERVICES, WORKSHOPS } from "./seed-data"

/** Gives the sample workshops rates for work at the buyer's place, once. */
export async function addSampleSiteServices(container: MedusaContainer) {
  const [, have] = await services(container).site.listAndCountSiteServices({}, { take: 1 })
  if (have) return
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "seller", fields: ["id", "email"], filters: { email: WORKSHOPS.map((w) => w.email) },
  })
  const sellers = data as unknown as { id: string; email: string }[]
  for (const { workshop, kind, rates: [rate_s, rate_m, rate_l, rate_xl], note } of SITE_SERVICES) {
    const seller = sellers.find((s) => s.email === WORKSHOPS[workshop].email)
    if (seller) await saveSiteServiceWorkflow(container).run({ input: { seller_id: seller.id, kind, is_active: true, note, rate_s, rate_m, rate_l, rate_xl } })
  }
}
