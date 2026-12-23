import { model } from "@medusajs/framework/utils"

export const AlertLog = model.define("alert_log", {
  id: model.id({ prefix: "alrt" }).primaryKey(),
  to: model.text(),
  template: model.text(),
  channel: model.enum(["whatsapp", "sms", "none"]),
  body: model.text(),
  status: model.enum(["sent", "failed", "not_configured"]),
  error: model.text().nullable(),
  reference: model.text().index().nullable(),
})
