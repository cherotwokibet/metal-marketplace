import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findWorkshopOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"
import { payment } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { recordPaymentWorkflow } from "../../../../../../workflows/record-payment"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id, member_id } = sellerOf(req)
  const order = await findWorkshopOrder(req.scope, req.params.id, seller_id)
  await recordPaymentWorkflow(req.scope).run({ input: { ...parse(payment, req.body), order_id: order.order_id, recorded_by: member_id } })
  res.status(201).json({ order: await orderDetail(req.scope, order, "workshop") })
}
