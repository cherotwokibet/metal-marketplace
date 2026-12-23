import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { priceBasket } from "../../../../lib/basket"
import { parse } from "../../../../lib/errors"
import { priceRequest } from "../../../../lib/schemas"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({ workshops: await priceBasket(req.scope, parse(priceRequest, req.body)) })
}
