import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { reason } from "../../../../../../lib/schemas"
import { voidPaymentWorkflow } from "../../../../../../workflows/record-payment"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await voidPaymentWorkflow(req.scope).run({
    input: { payment_id: req.params.id, reason: parse(reason, req.body).reason },
  })
  res.json({ payment: result })
}
