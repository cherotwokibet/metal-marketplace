import type { MedusaContainer } from "@medusajs/framework/types"
import { loadCatalogue } from "./catalogue"
import { deliveryFee, largestSizeClass, type SizeClass } from "./delivery"
import { invalid, notAllowed, ruled } from "./errors"
import type { DeliveryMethod } from "./order-status"
import { unitPrice } from "./pricing"
import { services } from "./services"
import { jobsFor, offeredFor, type JobDraft, type OfferedService, type OrderKind, type PricedLine } from "./site-work"

export type BasketLine = {
  offer_id: string; quantity: number; width_mm?: number | null; height_mm?: number | null
  design_note?: string | null; design_files?: string[]
  /** Work at the buyer's place, such as fitting this item. */
  services?: OrderKind[]
}

export type OrderDraft = {
  seller_id: string
  kind: "catalogue" | "custom"
  quote_id: string | null
  items: {
    title: string
    subtitle: string | null
    quantity: number
    unit_price: number
    product_id?: string
    variant_id?: string
    offer_id?: string
    thumbnail?: string | null
    metadata: Record<string, unknown>
    /** What this workshop can do for this item, for the checkout to offer. It isn't kept on the order. */
    offered?: OfferedService[]
  }[]
  items_total: number
  size_class: SizeClass
  delivery_fee: number
  delivery_fee_pending: boolean
  deposit_required: number
  warranty_days: number
  /** Priced and paid apart from the order. */
  jobs?: JobDraft[]
}

export const sizeLabel = (w?: number | null, h?: number | null) =>
  w && h ? `${w} × ${h} mm` : w ? `${w} mm` : null

export async function zoneFor(container: MedusaContainer, method: DeliveryMethod, zoneId?: string | null) {
  if (method === "pickup") return null
  if (!zoneId) throw invalid("Choose a delivery area")
  const [zone] = await services(container).desk.listDeliveryZones({ id: zoneId, is_active: true, kind: method })
  if (!zone) throw invalid("We don't deliver to that area yet")
  return zone
}

/** Kept on the order line, so the workshop sees the wish beside the item it is about. */
export const design = (note?: string | null, files?: string[] | null) => ({
  ...(note ? { design_note: note } : {}), ...(files?.length ? { design_files: files } : {}),
})
const hasDesign = (d: OrderDraft) => d.items.some((i) => i.metadata.design_note || i.metadata.design_files)
/** A custom job, or a shop item with a wish of the buyer's own, is agreed in writing before work starts. So is a size we measure first. */
export const needsAgreement = (d: OrderDraft) => d.kind === "custom" || hasDesign(d) || !!d.jobs?.some((j) => j.kind === "measuring")

/** Splits a basket into one priced draft per workshop. Prices never come from the browser. */
export async function priceBasket(
  container: MedusaContainer,
  input: { lines: BasketLine[]; method: DeliveryMethod; zone_id?: string | null }
): Promise<(OrderDraft & { workshop_name: string })[]> {
  const items = await loadCatalogue(container, [...new Set(input.lines.map((l) => l.offer_id))])
  const byOffer = new Map(items.map((i) => [i.offer_id, i]))
  const zone = await zoneFor(container, input.method, input.zone_id)
  const offered = await services(container).site.listSiteServices({ seller_id: [...new Set(items.map((i) => i.workshop.id))], is_active: true }, { take: 1000 })
  const drafts = new Map<string, OrderDraft & { workshop_name: string; classes: SizeClass[]; work: PricedLine[] }>()

  for (const line of input.lines) {
    const item = byOffer.get(line.offer_id)
    if (!item) throw invalid("Something in your basket is no longer for sale. Remove it and try again.")
    const sized = item.pricing.mode !== "fixed"
    const width = sized ? line.width_mm : null
    const height = item.pricing.mode === "per_sqft" ? line.height_mm : null
    const price = ruled(() => unitPrice(item.pricing, { width_mm: width, height_mm: height }))
    const draft = drafts.get(item.workshop.id) ?? {
      seller_id: item.workshop.id, workshop_name: item.workshop.name, kind: "catalogue" as const, quote_id: null,
      items: [], items_total: 0, size_class: "S" as SizeClass, delivery_fee: 0, delivery_fee_pending: false,
      deposit_required: 0, warranty_days: 30, classes: [], work: [],
    }
    draft.items.push({
      title: item.title, subtitle: sizeLabel(width, height), quantity: line.quantity, unit_price: price,
      product_id: item.product_id, variant_id: item.variant_id, offer_id: item.offer_id, thumbnail: item.thumbnail,
      metadata: { width_mm: width ?? null, height_mm: height ?? null, material: item.material, gauge: item.gauge, finish: item.finish, ...design(line.design_note, line.design_files) },
      offered: input.method === "courier" ? [] : offeredFor(offered.filter((s) => s.seller_id === item.workshop.id), item.size_class),
    })
    draft.work.push({ title: item.title, quantity: line.quantity, size_class: item.size_class, services: line.services ?? [] })
    draft.items_total += price * line.quantity
    draft.classes.push(item.size_class)
    drafts.set(item.workshop.id, draft)
  }

  return [...drafts.values()].map(({ classes, work, ...draft }) => {
    if (input.method === "courier" && work.some((w) => w.services.length)) throw invalid("Workshops can't come to another town yet. Choose delivery around Eldoret, or take the extra work off.")
    const jobs = ruled(() => jobsFor(work, offered.filter((s) => s.seller_id === draft.seller_id)))
    const sizeClass = largestSizeClass(classes)
    const fee = zone ? deliveryFee(zone, sizeClass) : 0
    return { ...draft, jobs, size_class: sizeClass, delivery_fee: fee ?? 0, delivery_fee_pending: fee === null }
  })
}

/** New workshops take smaller orders until the trial period ends. */
export async function assertTrialLimits(container: MedusaContainer, drafts: Pick<OrderDraft, "seller_id" | "items_total">[], reader: "buyer" | "workshop" = "buyer") {
  const profiles = await services(container).workshops.listWorkshopProfiles({ seller_id: drafts.map((d) => d.seller_id) })
  for (const d of drafts) {
    const p = profiles.find((x) => x.seller_id === d.seller_id)
    if (!p?.verified_at) throw notAllowed("This workshop isn't taking orders yet")
    const inTrial = !!p.trial_ends_at && new Date(p.trial_ends_at) > new Date()
    if (inTrial && p.trial_order_limit !== null && d.items_total > p.trial_order_limit) {
      const limit = `KES ${p.trial_order_limit.toLocaleString("en-KE")}`
      throw notAllowed(reader === "workshop"
        ? `New workshops can take orders up to ${limit}. Call our office to raise your limit.`
        : `This workshop is new and can take orders up to ${limit} for now`)
    }
  }
}
