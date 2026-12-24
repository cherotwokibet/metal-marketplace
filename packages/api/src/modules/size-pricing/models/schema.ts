import { model } from "@medusajs/framework/utils"
import { PRICING_MODES } from "../../../lib/pricing"
import { SIZE_CLASSES } from "../../../lib/delivery"

/** How one workshop's offer is priced. Keyed by offer because each workshop sets its own rate. */
export const OfferPricing = model.define("offer_pricing", {
  id: model.id({ prefix: "opr" }).primaryKey(),
  offer_id: model.text().unique(),
  seller_id: model.text().index(),
  mode: model.enum([...PRICING_MODES]).default("fixed"),
  rate: model.number(),
  min_charge: model.number().default(0),
  min_width_mm: model.number().nullable(),
  max_width_mm: model.number().nullable(),
  min_height_mm: model.number().nullable(),
  max_height_mm: model.number().nullable(),
  size_class: model.enum([...SIZE_CLASSES]).default("M"),
  lead_time_days: model.number().default(3),
  material: model.text().nullable(),
  gauge: model.text().nullable(),
  finish: model.text().nullable(),
  /** The workshop's own pictures and videos of this item, in the order buyers see them. */
  media: model.json().nullable(),
})
