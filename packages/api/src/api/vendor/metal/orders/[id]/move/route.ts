import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findOrder, findWorkshopOrder } from "../../../../../../lib/find-order"
import { orderDetail } from "../../../../../../lib/order-view"
import { moveOrder } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { moveOrderWorkflow } from "../../../../../../workflows/move-order"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id, member_id } = sellerOf(req)
  const { order_id } = await findWorkshopOrder(req.scope, req.params.id, seller_id)
  await moveOrderWorkflow(req.scope).run({ input: { ...parse(moveOrder, req.body), order_id, actor: "workshop", actor_id: member_id } })
  res.json({ order: await orderDetail(req.scope, await findOrder(req.scope, order_id), "workshop") })
}
