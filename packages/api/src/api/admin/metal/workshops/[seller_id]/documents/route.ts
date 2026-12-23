import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { notFound, parse } from "../../../../../../lib/errors"
import { storeFiles } from "../../../../../../lib/files"
import { documentUpload } from "../../../../../../lib/schemas"
import { services } from "../../../../../../lib/services"
import { saveWorkshopProfileWorkflow } from "../../../../../../workflows/workshops"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = req.params
  const { kind, files } = parse(documentUpload, req.body)
  const [profile] = await services(req.scope).workshops.listWorkshopProfiles({ seller_id })
  if (!profile) throw notFound("Save the workshop's details first")
  const stored = await storeFiles(req.scope, files, { access: "private", allowPdf: true })
  const existing = (profile.documents as unknown as { kind: string; file_id: string; name: string }[] | null) ?? []
  const { result } = await saveWorkshopProfileWorkflow(req.scope).run({
    input: { seller_id, documents: [...existing, ...stored.map((f) => ({ kind, file_id: f.id, name: f.name }))] },
  })
  res.status(201).json({ profile: result })
}
