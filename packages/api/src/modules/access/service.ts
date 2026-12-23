import { ContainerRegistrationKeys, MedusaService } from "@medusajs/framework/utils"
import type { IPermissionResolver, PermissionActor, PermissionDefinition, PermissionMap } from "@mercurjs/types"
import { effectiveRole, staffPermissions, workshopPermissions } from "../../lib/access"
import { StaffMember, StaffRoleChange } from "./models/schema"

type Knex = (table: string) => { where(q: object): { first(...columns: string[]): Promise<{ role_id: string | null; is_owner: boolean } | undefined> } }

class AccessService extends MedusaService({ StaffMember, StaffRoleChange }) implements IPermissionResolver {
  protected readonly pg_: Knex

  constructor(container: Record<string, unknown>) {
    // eslint-disable-next-line prefer-rest-params
    super(...(arguments as unknown as [Record<string, unknown>]))
    this.pg_ = container[ContainerRegistrationKeys.PG_CONNECTION] as Knex
  }

  async resolvePermissions(actor: PermissionActor, catalog: PermissionDefinition[]): Promise<PermissionMap> {
    if (actor.surface === "vendor") {
      // Read on every request, like Mercur does for membership, so a removed or changed member is stopped at once.
      const member = await this.pg_("seller_member").where({ id: actor.seller_member_id ?? "", deleted_at: null }).first("role_id", "is_owner")
      return member ? workshopPermissions(member, catalog) : {}
    }
    // Secret API keys are made by the owner for other software.
    if (actor.actor_type !== "user") return staffPermissions("owner", catalog)
    return staffPermissions(effectiveRole(actor.actor_id, await this.listStaffMembers({}, { take: 1000 })), catalog)
  }
}

export default AccessService
