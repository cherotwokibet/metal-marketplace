import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { planRoleChange, type StaffRole } from "../lib/access"
import { notFound, ruled } from "../lib/errors"
import { services } from "../lib/services"

export type SetStaffRoleInput = { user_id: string; role: StaffRole; changed_by: string }

const setStaffRoleStep = createStep(
  "set-staff-role",
  async ({ user_id, role, changed_by }: SetStaffRoleInput, { container }) => {
    const { access } = services(container)
    const [user] = await container.resolve(Modules.USER).listUsers({ id: user_id })
    if (!user) throw notFound("Staff member not found")
    const rows = await access.listStaffMembers({}, { take: 1000 })
    const saves = ruled(() => planRoleChange(rows, changed_by, user_id, role))
    const undo: { created: string[]; changed: { id: string; role: StaffRole }[]; log: string[] } = { created: [], changed: [], log: [] }
    for (const s of saves) {
      const before = rows.find((r) => r.user_id === s.user_id)
      if (before?.role === s.role) continue
      if (before) {
        await access.updateStaffMembers({ id: before.id, role: s.role })
        undo.changed.push({ id: before.id, role: before.role as StaffRole })
      } else undo.created.push((await access.createStaffMembers(s)).id)
      undo.log.push((await access.createStaffRoleChanges({ user_id: s.user_id, from_role: before?.role ?? null, to_role: s.role, changed_by })).id)
    }
    return new StepResponse({ user_id, role }, undo)
  },
  async (undo, { container }) => {
    if (!undo) return
    const { access } = services(container)
    for (const row of undo.changed) await access.updateStaffMembers(row)
    if (undo.created.length) await access.deleteStaffMembers(undo.created)
    if (undo.log.length) await access.deleteStaffRoleChanges(undo.log)
  }
)

export const setStaffRoleWorkflow = createWorkflow("set-staff-role", function (input: SetStaffRoleInput) {
  return new WorkflowResponse(setStaffRoleStep(input))
})
