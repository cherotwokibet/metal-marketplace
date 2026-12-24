import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { findWorkshopOrder } from "../../../../../../lib/find-order"
import { orderMessage } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { postOrderMessageWorkflow } from "../../../../../../workflows/job-sheets"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id, member_id } = sellerOf(req)
  const { order_id } = await findWorkshopOrder(req.scope, req.params.id, seller_id)
  const { result } = await postOrderMessageWorkflow(req.scope).run({
    input: { ...parse(orderMessage, req.body), order_id, sender: "workshop", sender_id: member_id },
  })
  res.status(201).json({ message: { id: result.id } })
}
