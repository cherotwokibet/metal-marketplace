import type { MedusaContainer } from "@medusajs/framework/types"
import { notFound } from "./errors"
import { services } from "./services"

/** `scope` pins the order to its buyer or workshop, so nobody can open another's by id. */
export async function findOrder(
  container: MedusaContainer, order_id: string, scope: { customer_id?: string; seller_id?: string } = {}
) {
  const [order] = await services(container).desk.listDeskOrders({ order_id, ...scope })
  if (!order) throw notFound("Order not found")
  return order
}

/** Workshops only learn about an order once staff have confirmed it, also when it was cancelled before that. */
export async function findWorkshopOrder(container: MedusaContainer, order_id: string, seller_id: string) {
  const order = await findOrder(container, order_id, { seller_id })
  if (!order.confirmed_at) throw notFound("Order not found")
  return order
}

/** Work at a buyer's place, pinned to its buyer or workshop the same way. */
export async function findSiteJob(container: MedusaContainer, id: string, scope: { customer_id?: string; seller_id?: string } = {}) {
  const [job] = await services(container).site.listSiteJobs({ id, ...scope })
  if (!job) throw notFound("That work wasn't found")
  return job
}

export async function findWorkshopSiteJob(container: MedusaContainer, id: string, seller_id: string) {
  const job = await findSiteJob(container, id, { seller_id })
  await findWorkshopOrder(container, job.order_id, seller_id)
  return job
}
