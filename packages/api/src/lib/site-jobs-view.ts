import type { MedusaContainer } from "@medusajs/framework/types"
import type { DeliveryMethod, DeskStatus } from "./order-status"
import { services } from "./services"
import { askableKinds, OPEN_JOB, type JobStatus } from "./site-work"

type Site = ReturnType<typeof services>["site"]
export type SiteJobRow = Awaited<ReturnType<Site["listSiteJobs"]>>[number]

/** Jobs with what was paid for each. */
export async function siteJobs(container: MedusaContainer, filter: Record<string, unknown>, take = 200) {
  const { site, payments } = services(container)
  const jobs = await site.listSiteJobs(filter, { order: { created_at: "ASC" }, take })
  const paid = jobs.length ? await payments.listPaymentRecords({ order_id: jobs.map((j) => j.id), voided_at: null }, { take: 1000 }) : []
  return jobs.map(({ customer_id: _c, ...j }) => {
    const p = paid.find((x) => x.order_id === j.id)
    return { ...j, payment: p ? { amount: p.amount, method: p.method, mpesa_code: p.mpesa_code, received_by: p.received_by, received_at: p.received_at } : null }
  })
}

/** What this buyer can still ask the workshop to do for the order. */
export async function askable(container: MedusaContainer, order: { status: string; seller_id: string; method: DeliveryMethod }, jobs: { kind: string; status: string }[]) {
  const offered = await services(container).site.listSiteServices({ seller_id: order.seller_id })
  return askableKinds(order.status as DeskStatus, offered, jobs.filter((j) => OPEN_JOB.includes(j.status as JobStatus)).map((j) => j.kind), order.method)
}

/** The same jobs with their order beside them, for the lists in the panels. Orders nobody has confirmed stay out. */
export async function siteJobList(container: MedusaContainer, scope: { seller_id?: string } = {}) {
  const { desk } = services(container)
  const [open, closed] = await Promise.all([
    siteJobs(container, { ...scope, status: OPEN_JOB }, 1000),
    services(container).site.listSiteJobs({ ...scope, status: ["done", "cancelled"] }, { order: { updated_at: "DESC" }, take: 50 })
      .then((recent) => (recent.length ? siteJobs(container, { id: recent.map((j) => j.id) }) : [])),
  ])
  const all = [...open, ...closed.reverse()]
  const orders = all.length ? await desk.listDeskOrders({ order_id: [...new Set(all.map((j) => j.order_id))], confirmed_at: { $ne: null } }, { take: 2000 }) : []
  return all.flatMap((j) => {
    const o = orders.find((x) => x.order_id === j.order_id)
    return o ? [{
      ...j, order: { display_no: o.display_no, status: o.status, buyer_name: o.buyer_name, buyer_phone: o.buyer_phone, warranty_until: o.warranty_until },
    }] : []
  })
}
