import { model } from "@medusajs/framework/utils"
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
