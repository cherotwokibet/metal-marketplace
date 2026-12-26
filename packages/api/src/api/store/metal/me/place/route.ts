import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { expandPlaceLink } from "../../../../../lib/place-link"
import { placeLink } from "../../../../../lib/schemas"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ link: await expandPlaceLink(parse(placeLink, req.body).link) })
}
