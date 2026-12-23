import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { message } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { postMessageWorkflow } from "../../../../../../workflows/quotes"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await postMessageWorkflow(req.scope).run({
    input: { request_id: req.params.id, seller_id: sellerOf(req).seller_id, sender: "workshop", body: parse(message, req.body).body },
  })
  res.status(201).json({ message: result })
}
