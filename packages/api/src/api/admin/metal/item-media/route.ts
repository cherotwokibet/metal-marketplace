import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { productMedia } from "../../../../lib/media"

type Product = { id: string; title: string; status: string; images: { url: string; rank: number | null }[] | null; metadata: Record<string, unknown> | null }

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product", fields: ["id", "title", "status", "images.url", "images.rank", "metadata"],
  })
  res.json({
    items: (data as unknown as Product[]).map((p) => ({ product_id: p.id, title: p.title, status: p.status, media: productMedia(p) }))
      .sort((a, b) => a.title.localeCompare(b.title)),
  })
}
