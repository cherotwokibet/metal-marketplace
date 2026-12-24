import { model } from "@medusajs/framework/utils"
import { STAFF_ROLES } from "../../../lib/access"

/** The role of one person who signs in to the staff panel. */
export const StaffMember = model.define("staff_member", {
  id: model.id({ prefix: "staff" }).primaryKey(),
  user_id: model.text().unique(),
  role: model.enum([...STAFF_ROLES]),
})

/** Every change of a role, so it's clear later who let whom in. */
export const StaffRoleChange = model.define("staff_role_change", {
  id: model.id({ prefix: "srch" }).primaryKey(),
  user_id: model.text().index(),
  from_role: model.text().nullable(),
  to_role: model.text(),
  changed_by: model.text(),
})
