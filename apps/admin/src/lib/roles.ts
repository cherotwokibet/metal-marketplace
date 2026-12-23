export type StaffRole = "owner" | "manager" | "orders" | "accounts"

/** One plain sentence each. The rules themselves are in packages/api/src/lib/access.ts. */
export const ROLES: Record<StaffRole, { name: string; scope: string }> = {
  owner: { name: "Owner", scope: "Everything, including who works here and what they can do." },
  manager: { name: "Manager", scope: "Runs the shop: orders, workshops, prices and money. Can't change roles, keys or store settings." },
  orders: { name: "Order desk", scope: "Calls buyers, moves orders on, records payments and settles problems. Doesn't see commission or ID documents." },
  accounts: { name: "Accounts", scope: "Payments and commission. Can look at orders but not move them on." },
}
