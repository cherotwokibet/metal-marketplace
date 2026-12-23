import { model } from "@medusajs/framework/utils"

export const WorkshopProfile = model.define("workshop_profile", {
  id: model.id({ prefix: "wsp" }).primaryKey(),
  seller_id: model.text().unique(),
  is_anchor: model.boolean().default(false),
  owner_name: model.text().nullable(),
  owner_id_number: model.text().nullable(),
  kra_pin: model.text().nullable(),
  is_vat_registered: model.boolean().default(false),
  /** [{ kind, file_id, name }] in private storage. */
  documents: model.json().nullable(),
  phone: model.text().nullable(),
  till_number: model.text().nullable(),
  address: model.text().nullable(),
  opening_hours: model.text().nullable(),
  lat: model.float().nullable(),
  lng: model.float().nullable(),
  /** Category handles this workshop quotes on. */
  categories: model.json().nullable(),
  work_photos: model.json().nullable(),
  visit_date: model.dateTime().nullable(),
  visit_note: model.text().nullable(),
  verified_at: model.dateTime().nullable(),
  verified_by: model.text().nullable(),
  trial_ends_at: model.dateTime().nullable(),
  /** Largest order, in KES, during the trial. Null means no limit. */
  trial_order_limit: model.number().nullable(),
  commission_catalogue_bps: model.number().default(1000),
  commission_custom_bps: model.number().default(700),
})
