import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { notFound } from "../../../../../../../lib/errors"
import { sniff } from "../../../../../../../lib/files"
import { unseal } from "../../../../../../../lib/sealed"
import { services } from "../../../../../../../lib/services"

/** The only way to read an identity document. It streams to signed-in staff and is never cached. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [profile] = await services(req.scope).workshops.listWorkshopProfiles({ seller_id: req.params.seller_id })
  const document = (profile?.documents as unknown as { file_id: string }[] | null)?.[Number(req.params.index)]
  if (!document) throw notFound("Document not found")
  const buffer = unseal(await req.scope.resolve(Modules.FILE).getAsBuffer(document.file_id))
  res.setHeader("Content-Type", sniff(buffer)?.mime ?? "application/octet-stream")
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.end(buffer)
}
