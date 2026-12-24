import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { storeVideo } from "../../../../../lib/files"
import { sellerOf } from "../../../../../lib/vendor"

/** The body is the video itself, because base64 would add a third to an already big upload. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.status(201).json({ file: await storeVideo(req, sellerOf(req).seller_id) })
}
