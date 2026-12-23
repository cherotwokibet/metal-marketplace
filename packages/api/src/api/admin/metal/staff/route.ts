import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { effectiveRole } from "../../../../lib/access"
import { services } from "../../../../lib/services"

/** Everyone who can sign in to the staff panel, their role, and the latest role changes. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { access } = services(req.scope)
  const [users, rows, changes] = await Promise.all([
    req.scope.resolve(Modules.USER).listUsers({}, { take: 1000, order: { created_at: "ASC" } }),
    access.listStaffMembers({}, { take: 1000 }),
    access.listStaffRoleChanges({}, { take: 20, order: { created_at: "DESC" } }),
  ])
  const name = (id: string) => {
    const u = users.find((x) => x.id === id)
    return u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email : "Someone who has left"
  }
  res.json({
    me: { id: req.auth_context.actor_id, role: effectiveRole(req.auth_context.actor_id, rows) },
    staff: users.map((u) => ({
      id: u.id, email: u.email, name: name(u.id), created_at: u.created_at,
      role: effectiveRole(u.id, rows), is_set: rows.some((r) => r.user_id === u.id),
    })),
    changes: changes.map((c) => ({ id: c.id, who: name(c.user_id), from: c.from_role, to: c.to_role, by: name(c.changed_by), at: c.created_at })),
  })
}
