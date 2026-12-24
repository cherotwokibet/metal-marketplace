import { model } from "@medusajs/framework/utils"
import { SHEET_STATUSES } from "../../../lib/agreement"
import { ORDER_STATUSES } from "../../../lib/order-status"
import { SIZE_CLASSES } from "../../../lib/delivery"

/** The pilot's working record for one Medusa order: confirmation, handover and status. */
export const DeskOrder = model.define("desk_order", {
  id: model.id({ prefix: "desk" }).primaryKey(),
  order_id: model.text().unique(),
  /** Shared by the orders of one checkout, so a retry can find them. */
  placement_key: model.text().index(),
  display_no: model.number(),
  seller_id: model.text().index(),
  customer_id: model.text().index(),
  buyer_name: model.text(),
  buyer_phone: model.text(),
  kind: model.enum(["catalogue", "custom"]).default("catalogue"),
  quote_id: model.text().nullable(),
  status: model.enum([...ORDER_STATUSES]).index().default("placed"),

  items_total: model.number(),
  delivery_fee: model.number().default(0),
  delivery_fee_pending: model.boolean().default(false),
  total: model.number(),
  deposit_required: model.number().default(0),

  method: model.enum(["pickup", "delivery", "courier"]),
  size_class: model.enum([...SIZE_CLASSES]),
  zone_id: model.text().nullable(),
  site_address: model.text().nullable(),
  lat: model.float().nullable(),
  lng: model.float().nullable(),
  buyer_note: model.text().nullable(),

  code: model.text(),
  code_attempts: model.number().default(0),
  rider_name: model.text().nullable(),
  rider_phone: model.text().nullable(),
  proof_photo_url: model.text().nullable(),

  confirmed_by: model.text().nullable(),
  confirmed_at: model.dateTime().nullable(),
  confirmation_note: model.text().nullable(),
  completed_at: model.dateTime().nullable(),
  warranty_until: model.dateTime().nullable(),
  warranty_days: model.number().default(30),
  /** Work waits for an agreed job sheet: custom jobs, and items with a design of the buyer's own. */
  agreement_required: model.boolean().default(false),
  cancel_reason: model.text().nullable(),
})

export const DeskEvent = model.define("desk_event", {
  id: model.id({ prefix: "devt" }).primaryKey(),
  order_id: model.text().index(),
  from_status: model.text().nullable(),
  to_status: model.text(),
  actor: model.enum(["buyer", "workshop", "admin"]),
  actor_id: model.text(),
  note: model.text().nullable(),
})

/**
 * What the workshop and the buyer agree on before work starts. A sheet is never edited: a change is a new version,
 * so the buyer's yes always belongs to the exact words, pictures and price they saw.
 */
export const JobSheet = model.define("job_sheet", {
  id: model.id({ prefix: "jsht" }).primaryKey(),
  order_id: model.text().index(),
  version: model.number(),
  work: model.text(),
  materials: model.text(),
  finish: model.text(),
  extras: model.text().nullable(),
  ready_by: model.text(),
  files: model.json().nullable(),
  /** Whole KES added to the order, or taken off when negative. */
  price_change: model.number().default(0),
  price_reason: model.text().nullable(),
  /** What the whole order costs once this sheet is agreed. */
  total: model.number(),
  deposit_required: model.number().default(0),
  status: model.enum([...SHEET_STATUSES]).default("sent"),
  sent_by: model.text(),
  answer_note: model.text().nullable(),
  /** Staff can answer for a buyer they spoke to on the phone. */
  answered_by: model.enum(["buyer", "admin"]).nullable(),
  answered_by_id: model.text().nullable(),
  answered_at: model.dateTime().nullable(),
})

/** One conversation per order, for the buyer, the workshop and marketplace staff. */
export const OrderMessage = model.define("order_message", {
  id: model.id({ prefix: "omsg" }).primaryKey(),
  order_id: model.text().index(),
  sender: model.enum(["buyer", "workshop", "admin"]),
  sender_id: model.text(),
  body: model.text(),
  files: model.json().nullable(),
})

/** Counts videos per person, because a few big ones could fill the server's disk. */
export const VideoUpload = model.define("video_upload", {
  id: model.id({ prefix: "vid" }).primaryKey(),
  owner_id: model.text().index(),
  bytes: model.number(),
})

/** A null rate means staff quote that trip by hand. */
export const DeliveryZone = model.define("delivery_zone", {
  id: model.id({ prefix: "zone" }).primaryKey(),
  name: model.text(),
  areas: model.text().nullable(),
  kind: model.enum(["delivery", "courier"]).default("delivery"),
  rate_s: model.number().nullable(),
  rate_m: model.number().nullable(),
  rate_l: model.number().nullable(),
  rate_xl: model.number().nullable(),
  is_active: model.boolean().default(true),
})

export const Dispute = model.define("order_dispute", {
  id: model.id({ prefix: "disp" }).primaryKey(),
  order_id: model.text().index(),
  seller_id: model.text().index(),
  customer_id: model.text(),
  reason: model.text(),
  photos: model.json().nullable(),
  workshop_reply: model.text().nullable(),
  workshop_replied_at: model.dateTime().nullable(),
  status: model.enum(["open", "resolved"]).default("open"),
  resolution: model.text().nullable(),
  resolved_at: model.dateTime().nullable(),
})
