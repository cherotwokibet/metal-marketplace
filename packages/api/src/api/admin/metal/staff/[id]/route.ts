import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../../lib/errors"
import { staffRole } from "../../../../../lib/schemas"
import { setStaffRoleWorkflow } from "../../../../../workflows/staff-roles"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await setStaffRoleWorkflow(req.scope).run({
    input: { user_id: req.params.id, role: parse(staffRole, req.body).role, changed_by: req.auth_context.actor_id },
  })
  res.json({ staff: result })
}
