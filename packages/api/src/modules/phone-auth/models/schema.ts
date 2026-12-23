import { model } from "@medusajs/framework/utils"

export const PhoneCode = model.define("phone_code", {
  id: model.id({ prefix: "otp" }).primaryKey(),
  phone: model.text().index(),
  code_hash: model.text(),
  expires_at: model.dateTime(),
  attempts: model.number().default(0),
  consumed_at: model.dateTime().nullable(),
  ip: model.text().nullable(),
})

export const Buyer = model.define("buyer", {
  id: model.id({ prefix: "buy" }).primaryKey(),
  phone: model.text().unique(),
  customer_id: model.text().unique(),
  name: model.text().nullable(),
  /** Deliveries refused or missed. Two or more shows a warning in the confirmation queue. */
  refusals: model.number().default(0),
  is_blocked: model.boolean().default(false),
})
