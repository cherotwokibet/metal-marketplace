import { model } from "@medusajs/framework/utils"
import { JOB_STATUSES, SITE_KINDS } from "../../../lib/site-work"

/** What one workshop does at a buyer's place. Rates go by item size, like delivery. An empty rate is priced after a look. */
export const SiteService = model
  .define("site_service", {
    id: model.id({ prefix: "ssrv" }).primaryKey(),
    seller_id: model.text(),
    kind: model.enum([...SITE_KINDS]),
    is_active: model.boolean().default(true),
    rate_s: model.number().nullable(),
    rate_m: model.number().nullable(),
    rate_l: model.number().nullable(),
    rate_xl: model.number().nullable(),
    /** What the price covers, in the workshop's words. */
    note: model.text().nullable(),
  })
  .indexes([{ on: ["seller_id", "kind"], unique: true, where: "deleted_at IS NULL" }])

/**
 * One piece of work at a buyer's place. It is priced, booked and paid apart from its order, because it happens after
 * the handover. Its payment and commission rows carry this id in `order_id`, so no order total counts them.
 */
export const SiteJob = model.define("site_job", {
  id: model.id({ prefix: "sjob" }).primaryKey(),
  order_id: model.text().index(),
  seller_id: model.text().index(),
  customer_id: model.text().index(),
  kind: model.enum([...SITE_KINDS]),
  /** Chosen with the order, or asked for after it. */
  with_order: model.boolean(),
  status: model.enum([...JOB_STATUSES]).default("asked"),
  covers: model.text(),
  /** Null until the workshop names one. 0 when the warranty or the quote covers it. */
  price: model.number().nullable(),
  files: model.json().nullable(),
  site_address: model.text().nullable(),
  lat: model.float().nullable(),
  lng: model.float().nullable(),
  /** Days in Nairobi, as YYYY-MM-DD. */
  wanted_on: model.text().nullable(),
  visit_on: model.text().nullable(),
  offer_note: model.text().nullable(),
  answered_by: model.enum(["buyer", "admin"]).nullable(),
  agreed_at: model.dateTime().nullable(),
  done_at: model.dateTime().nullable(),
  done_note: model.text().nullable(),
  done_photos: model.json().nullable(),
  cancelled_by: model.enum(["buyer", "workshop", "admin"]).nullable(),
  cancel_reason: model.text().nullable(),
})
