import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { PricingMode, PricingRule } from "./pricing"
import type { SizeClass } from "./delivery"
import { isVideo, itemMedia, productMedia } from "./media"
import { services } from "./services"

export type CatalogueItem = {
  offer_id: string
  product_id: string
  variant_id: string
  handle: string
  title: string
  description: string | null
  thumbnail: string | null
  /** Pictures only, so every place that shows a picture can use them as they are. */
  images: string[]
  videos: string[]
  categories: { name: string; handle: string }[]
  workshop: { id: string; name: string; handle: string; address: string | null }
  pricing: PricingRule
  size_class: SizeClass
  lead_time_days: number
  material: string | null
  gauge: string | null
  finish: string | null
}

type OfferRow = {
  id: string
  seller_id: string
  variant_id: string
  product_id: string
  seller: { id: string; name: string; handle: string; status: string; closed_from: Date | null; closed_to: Date | null } | null
  product: {
    id: string
    handle: string
    title: string
    description: string | null
    thumbnail: string | null
    status: string
    images: { url: string; rank: number | null }[] | null
    metadata: Record<string, unknown> | null
    categories: { name: string; handle: string }[] | null
  } | null
}

const isClosed = (s: { closed_from: Date | null; closed_to: Date | null }, now: Date) =>
  !!s.closed_from && new Date(s.closed_from) <= now && (!s.closed_to || new Date(s.closed_to) >= now)

/**
 * Everything a buyer can order: published products offered by open, verified workshops.
 * The price always comes from the workshop's own pricing rule. An offer without one isn't for sale yet.
 */
export async function loadCatalogue(container: MedusaContainer, offerIds?: string[]): Promise<CatalogueItem[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const s = services(container)

  const profiles = await s.workshops.listWorkshopProfiles({ verified_at: { $ne: null } }, { take: null as unknown as number })
  const profileBySeller = new Map(profiles.map((p) => [p.seller_id, p]))
  if (!profiles.length) return []

  const { data } = await query.graph({
    entity: "offer",
    fields: [
      "id", "seller_id", "variant_id", "product_id",
      "seller.id", "seller.name", "seller.handle", "seller.status", "seller.closed_from", "seller.closed_to",
      "product.id", "product.handle", "product.title", "product.description", "product.thumbnail", "product.status",
      "product.images.url", "product.images.rank", "product.metadata", "product.categories.name", "product.categories.handle",
    ],
    filters: { seller_id: [...profileBySeller.keys()], ...(offerIds ? { id: offerIds } : {}) },
  })
  const offers = data as unknown as OfferRow[]
  const rules = await s.pricing.listOfferPricings(
    { offer_id: offers.map((o) => o.id) },
    { take: null as unknown as number }
  )
  const ruleByOffer = new Map(rules.map((r) => [r.offer_id, r]))
  const now = new Date()

  return offers.flatMap((o) => {
    if (!o.product || o.product.status !== "published" || o.seller?.status !== "open" || isClosed(o.seller, now)) return []
    const rule = ruleByOffer.get(o.id)
    if (!rule) return []
    const mode = rule.mode as PricingMode
    const media = itemMedia((rule.media as unknown as string[] | null) ?? [], productMedia(o.product))
    const images = media.filter((u) => !isVideo(u))
    return [{
      offer_id: o.id,
      product_id: o.product_id,
      variant_id: o.variant_id,
      handle: o.product.handle,
      title: o.product.title,
      description: o.product.description,
      thumbnail: images[0] ?? o.product.thumbnail,
      images,
      videos: media.filter(isVideo),
      categories: (o.product.categories ?? []).map(({ name, handle }) => ({ name, handle })),
      workshop: {
        id: o.seller.id, name: o.seller.name, handle: o.seller.handle,
        address: profileBySeller.get(o.seller_id)?.address ?? null,
      },
      pricing: {
        mode,
        rate: rule.rate,
        min_charge: mode === "fixed" ? 0 : rule.min_charge,
        min_width_mm: rule.min_width_mm ?? null,
        max_width_mm: rule.max_width_mm ?? null,
        min_height_mm: rule.min_height_mm ?? null,
        max_height_mm: rule.max_height_mm ?? null,
      },
      size_class: (rule.size_class ?? "M") as SizeClass,
      lead_time_days: rule.lead_time_days ?? 3,
      material: rule.material ?? null,
      gauge: rule.gauge ?? null,
      finish: rule.finish ?? null,
    }]
  })
}
