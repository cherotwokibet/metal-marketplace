import { model } from "@medusajs/framework/utils"

/** Money a workshop or rider received. The platform never holds it during the pilot. */
export const PaymentRecord = model
  .define("payment_record", {
    id: model.id({ prefix: "prec" }).primaryKey(),
    order_id: model.text().index(),
    seller_id: model.text().index(),
    amount: model.number(),
    method: model.enum(["cash", "mpesa_till", "counter"]),
    kind: model.enum(["deposit", "balance", "full"]),
    mpesa_code: model.text().nullable(),
    received_by: model.text(),
    recorded_by: model.text(),
    received_at: model.dateTime(),
    voided_at: model.dateTime().nullable(),
    void_reason: model.text().nullable(),
  })
  .indexes([
    { on: ["mpesa_code"], unique: true, where: "deleted_at IS NULL AND voided_at IS NULL AND mpesa_code IS NOT NULL" },
  ])

export const CommissionEntry = model.define("commission_entry", {
  id: model.id({ prefix: "cent" }).primaryKey(),
  order_id: model.text().unique(),
  seller_id: model.text().index(),
  base_amount: model.number(),
  rate_bps: model.number(),
  amount: model.number(),
  invoice_month: model.text().index(),
  status: model.enum(["due", "invoiced", "paid"]).default("due"),
})
