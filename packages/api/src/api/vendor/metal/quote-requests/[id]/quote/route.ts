import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../../lib/errors"
import { sendQuote } from "../../../../../../lib/schemas"
import { sellerOf } from "../../../../../../lib/vendor"
import { sendQuoteWorkflow } from "../../../../../../workflows/quotes"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await sendQuoteWorkflow(req.scope).run({
    input: { ...parse(sendQuote, req.body), request_id: req.params.id, seller_id: sellerOf(req).seller_id },
  })
  res.status(201).json({ quote: result })
}
