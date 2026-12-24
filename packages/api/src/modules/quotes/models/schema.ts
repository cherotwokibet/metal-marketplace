import { model } from "@medusajs/framework/utils"

export const QuoteRequest = model.define("quote_request", {
  id: model.id({ prefix: "qreq" }).primaryKey(),
  display_id: model.autoincrement(),
  customer_id: model.text().index(),
  buyer_name: model.text(),
  buyer_phone: model.text(),
  category: model.text(),
  item_type: model.text(),
  description: model.text(),
  width_mm: model.number().nullable(),
  height_mm: model.number().nullable(),
  quantity: model.number().default(1),
  material: model.text(),
  gauge: model.text().nullable(),
  finish: model.text().nullable(),
  photos: model.json().nullable(),
  /** Kinds of work at the buyer's place to price in the quote, such as installation. */
  site_work: model.json().nullable(),
  site_address: model.text(),
  lat: model.float().nullable(),
  lng: model.float().nullable(),
  needed_by: model.dateTime().nullable(),
  status: model.enum(["open", "accepted", "cancelled"]).default("open"),
  accepted_quote_id: model.text().nullable(),
  order_id: model.text().nullable(),
})

export const QuoteInvite = model
  .define("quote_invite", {
    id: model.id({ prefix: "qinv" }).primaryKey(),
    request_id: model.text(),
    seller_id: model.text().index(),
  })
  .indexes([{ on: ["request_id", "seller_id"], unique: true, where: "deleted_at IS NULL" }])

export const Quote = model
  .define("metal_quote", {
    id: model.id({ prefix: "mq" }).primaryKey(),
    request_id: model.text(),
    seller_id: model.text().index(),
    /** [{ kind, label, amount }] with whole KES amounts. */
    lines: model.json(),
    total: model.number(),
    deposit_percent: model.number().default(50),
    size_class: model.enum(["S", "M", "L", "XL"]).default("L"),
    lead_time_days: model.number(),
    warranty_days: model.number().default(30),
    includes_delivery: model.boolean().default(false),
    valid_until: model.dateTime(),
    notes: model.text().nullable(),
    status: model.enum(["sent", "accepted", "declined", "withdrawn"]).default("sent"),
  })
  .indexes([{ on: ["request_id", "seller_id"], unique: true, where: "deleted_at IS NULL" }])

export const Milestone = model.define("quote_milestone", {
  id: model.id({ prefix: "qmil" }).primaryKey(),
  quote_id: model.text().index(),
  order_id: model.text().index(),
  position: model.number(),
  name: model.text(),
  /** KES due at this step; 0 for steps that only need photos. */
  amount: model.number().default(0),
  due_on: model.dateTime().nullable(),
  done_at: model.dateTime().nullable(),
  photos: model.json().nullable(),
  note: model.text().nullable(),
})

export const QuoteMessage = model.define("quote_message", {
  id: model.id({ prefix: "qmsg" }).primaryKey(),
  request_id: model.text().index(),
  seller_id: model.text(),
  sender: model.enum(["buyer", "workshop"]),
  body: model.text(),
})
