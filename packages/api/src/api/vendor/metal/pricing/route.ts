import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { parse } from "../../../../lib/errors"
import { productMedia } from "../../../../lib/media"
import { newOffer } from "../../../../lib/schemas"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"
import { sellItemWorkflow } from "../../../../workflows/sell-item"

type Row = {
  id: string; sku: string
  product: { title: string; thumbnail: string | null; status: string; images: { url: string; rank: number | null }[] | null; metadata: Record<string, unknown> | null } | null
  variant_id: string
}
type Product = { title: string; variants: { id: string; title: string }[] | null }

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { seller_id } = sellerOf(req)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "offer",
    fields: ["id", "sku", "product.title", "product.thumbnail", "product.images.url", "product.images.rank", "product.metadata", "product.status", "variant_id"],
    filters: { seller_id },
  })
  const { data: products } = await query.graph({
    entity: "product", fields: ["title", "variants.id", "variants.title"], filters: { status: "published" },
  })
  const rules = await services(req.scope).pricing.listOfferPricings({ seller_id }, { take: 5000 })
  res.json({
    offers: (data as unknown as Row[]).map((o) => ({
      offer_id: o.id, sku: o.sku, title: o.product?.title ?? o.sku, thumbnail: o.product?.thumbnail ?? null,
      status: o.product?.status ?? null,
      shared_media: o.product ? productMedia(o.product) : [],
      rule: rules.find((r) => r.offer_id === o.id) ?? null,
    })),
    /** Items in the shared catalogue that this workshop doesn't sell yet. */
    addable: (products as unknown as Product[]).flatMap((p) => {
      const variants = p.variants ?? []
      return variants
        .filter((v) => !(data as unknown as Row[]).some((o) => o.variant_id === v.id))
        .map((v) => ({ variant_id: v.id, title: variants.length > 1 ? `${p.title}, ${v.title}` : p.title }))
    }),
  })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await sellItemWorkflow(req.scope).run({ input: { ...parse(newOffer, req.body), ...sellerOf(req) } })
  res.status(201).json({ rule: result })
}
