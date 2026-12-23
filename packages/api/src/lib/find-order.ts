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
