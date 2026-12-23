import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { storeFiles } from "../../../../../lib/files"
import { upload } from "../../../../../lib/schemas"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.status(201).json({ files: await storeFiles(req.scope, parse(upload, req.body).files, { access: "public" }) })
}
