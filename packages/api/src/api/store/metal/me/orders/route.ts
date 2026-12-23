import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { parse } from "../../../../../lib/errors"
import { orderRows } from "../../../../../lib/order-view"
import { placeOrder } from "../../../../../lib/schemas"
import { services } from "../../../../../lib/services"
import { placeOrdersWorkflow } from "../../../../../workflows/place-orders"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const orders = await services(req.scope).desk.listDeskOrders(
    { customer_id: req.auth_context.actor_id }, { order: { created_at: "DESC" }, take: 100 }
  )
  res.json({ orders: await orderRows(req.scope, orders) })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { key, ...body } = parse(placeOrder, req.body)
  const customer_id = req.auth_context.actor_id
  const placementKey = `${customer_id}:${key}`
  const locking = req.scope.resolve(Modules.LOCKING)

  // A retry on a bad connection returns the orders the first try made.
  const orders = await locking.execute(`metal-place:${placementKey}`, async () => {
    const placed = await services(req.scope).desk.listDeskOrders({ placement_key: placementKey, customer_id })
    if (placed.length) return placed
    const { result } = await placeOrdersWorkflow(req.scope).run({ input: { ...body, key: placementKey, customer_id } })
    return result
  })
  res.status(201).json({ orders: orders.map(({ order_id, display_no, total }) => ({ order_id, display_no, total })) })
}
