import type { PermissionDefinition, PermissionMap, PermissionRight } from "@mercurjs/types"

/**
 * Who may do what, for marketplace staff and for people who work at a workshop.
 * Mercur enforces its own routes with these maps, and `needed` below covers our own `/metal` routes.
 */
export const STAFF_ROLES = ["owner", "manager", "orders", "accounts"] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

/** Staff without a role get this one, so a new colleague can help but can't change money or people. */
export const DEFAULT_STAFF_ROLE: StaffRole = "orders"

const ALL: PermissionRight[] = ["view", "edit", "manage"]
const metal = (key: string, surface: ("admin" | "vendor")[], label: string) =>
  ({ key: `metal_${key}`, group: "metal", surface, rights: ALL, label }) satisfies PermissionDefinition

export const METAL_PERMISSIONS: PermissionDefinition[] = [
  metal("orders", ["admin", "vendor"], "Orders"),
  metal("payments", ["admin", "vendor"], "Payments"),
  metal("problems", ["admin", "vendor"], "Problems"),
  metal("workshops", ["admin"], "Workshop checks"),
  metal("zones", ["admin"], "Delivery prices"),
  metal("commission", ["admin"], "Commission"),
  metal("messages", ["admin"], "Messages sent"),
  metal("quotes", ["vendor"], "Quote requests"),
  metal("prices", ["vendor"], "Item prices"),
  metal("profile", ["vendor"], "Workshop profile"),
]

const catalogue = (right: PermissionRight): PermissionMap => ({
  products: right, product_categories: right, product_collections: right, product_types: right, product_tags: right, product_attributes: right,
})

const STAFF: Record<Exclude<StaffRole, "owner" | "manager">, PermissionMap> = {
  orders: {
    metal_orders: "edit", metal_payments: "edit", metal_problems: "edit", metal_workshops: "view", metal_zones: "view", metal_messages: "view",
    ...catalogue("view"), offers: "view", sellers: "view", customers: "view", reviews: "edit", orders: "view", regions: "view",
  },
  accounts: {
    metal_orders: "view", metal_payments: "manage", metal_problems: "view", metal_workshops: "view", metal_zones: "view", metal_commission: "edit",
    ...catalogue("view"), offers: "view", sellers: "view", customers: "view", orders: "view", payments: "view", payouts: "view", commission_lines: "view", regions: "view",
  },
}

/** A manager runs the shop. People, keys and store settings stay with the owner. */
const MANAGER_LIMITS: Record<string, PermissionRight | null> = {
  users: "view", store: "view", api_keys: null, roles: null, "roles.owner": null, integrations: null, workflow_executions: null,
}

const WORKSHOP: Record<string, PermissionMap> = {
  role_seller_order_management: {
    metal_orders: "edit", metal_payments: "edit", metal_problems: "edit", metal_quotes: "manage", metal_prices: "view", metal_profile: "view",
    ...catalogue("view"), offers: "view", orders: "view", reviews: "edit", store: "view", members: "view", regions: "view",
  },
  role_seller_inventory_management: {
    metal_orders: "view", metal_prices: "edit", metal_profile: "view",
    ...catalogue("edit"), product_changes: "edit", offers: "manage", inventory_items: "manage", reservations: "manage", stock_locations: "view",
    shipping_profiles: "view", orders: "view", store: "view", members: "view", regions: "view",
  },
  role_seller_accounting: {
    metal_orders: "view", metal_payments: "edit", metal_problems: "view", metal_prices: "view", metal_profile: "view",
    ...catalogue("view"), offers: "view", orders: "view", payments: "view", payouts: "view", commission_lines: "view", store: "view", members: "view", regions: "view",
  },
  role_seller_support: {
    metal_orders: "view", metal_problems: "edit", metal_quotes: "edit", metal_prices: "view", metal_profile: "view",
    ...catalogue("view"), offers: "view", orders: "view", reviews: "edit", store: "view", members: "view", regions: "view",
  },
}

/**
 * The platform's own order and payment routes don't know our order rules: they show unconfirmed orders with the
 * buyer's phone, and can cancel an order behind the desk's back. Workshops get none of them, and staff can only look.
 */
const PLATFORM_ORDERS = /^(orders|payments|customers|customer_groups)(\.|$)/
const withoutPlatformOrders = (map: PermissionMap): PermissionMap =>
  Object.fromEntries(Object.entries(map).filter(([key]) => !PLATFORM_ORDERS.test(key)))
const lookOnly = (map: PermissionMap): PermissionMap => ({
  ...Object.fromEntries(Object.entries(map).filter(([key]) => !/^(orders|payments)\./.test(key))),
  ...(map.orders && { orders: "view" as const }), ...(map.payments && { payments: "view" as const }),
})

const RANK: Record<PermissionRight, number> = { view: 0, edit: 1, manage: 2 }
const highest = (d: PermissionDefinition) => d.rights.reduce((a, b) => (RANK[b] > RANK[a] ? b : a))
const everything = (catalog: PermissionDefinition[]): PermissionMap => Object.fromEntries(catalog.map((d) => [d.key, highest(d)]))

export function staffPermissions(role: StaffRole, catalog: PermissionDefinition[]): PermissionMap {
  if (role === "owner") return lookOnly(everything(catalog))
  if (role !== "manager") return STAFF[role]
  return Object.fromEntries(
    Object.entries(lookOnly(everything(catalog))).flatMap(([key, right]) => {
      const limit = MANAGER_LIMITS[key]
      return limit === null ? [] : [[key, limit ?? right]]
    })
  )
}

/** Workshop owners and administrators can do everything in their own workshop. A role we don't know can do nothing. */
export function workshopPermissions(member: { role_id: string | null; is_owner: boolean }, catalog: PermissionDefinition[]): PermissionMap {
  if (member.is_owner || member.role_id === "role_seller_administration") return withoutPlatformOrders(everything(catalog))
  return withoutPlatformOrders(WORKSHOP[member.role_id ?? ""] ?? {})
}

/**
 * Until someone is named owner, every staff account counts as one. That keeps a new or already running
 * marketplace working. After that, an account without a role gets the default.
 */
export function effectiveRole(user_id: string, rows: { user_id: string; role: string }[]): StaffRole {
  const own = rows.find((r) => r.user_id === user_id)
  if (own) return own.role as StaffRole
  return rows.some((r) => r.role === "owner") ? DEFAULT_STAFF_ROLE : "owner"
}

/** The rows to save when `caller` gives `user_id` a role. Throws when that would leave nobody in charge. */
export function planRoleChange(rows: { user_id: string; role: string }[], caller: string, user_id: string, role: StaffRole) {
  if (effectiveRole(caller, rows) !== "owner") throw new Error("Only an owner can change roles")
  if (caller === user_id && role !== "owner") throw new Error("You can't remove your own owner role. Ask another owner to do it.")
  const saves = [{ user_id, role }]
  // The first role ever given also writes down who gave it, so the marketplace always has a named owner.
  if (caller !== user_id && !rows.some((r) => r.user_id === caller)) saves.unshift({ user_id: caller, role: "owner" })
  return saves
}

type Rule = [method: "GET" | "POST" | "*", path: RegExp, key: string, right: PermissionRight]
const ADMIN_RULES: Rule[] = [
  ["GET", /^\/summary$/, "metal_orders", "view"],
  ["GET", /^\/staff$/, "users", "view"],
  ["*", /^\/staff\//, "users", "manage"],
  ["POST", /^\/orders\/[^/]+\/payments$/, "metal_payments", "edit"],
  ["*", /^\/payments\//, "metal_payments", "manage"],
  ["GET", /^\/orders(\/|$)/, "metal_orders", "view"],
  ["POST", /^\/orders\//, "metal_orders", "edit"],
  ["POST", /^\/buyers\//, "metal_orders", "edit"],
  ["POST", /^\/uploads(\/video)?$/, "metal_orders", "edit"],
  ["GET", /^\/disputes$/, "metal_problems", "view"],
  ["POST", /^\/disputes\//, "metal_problems", "edit"],
  ["GET", /^\/workshops$/, "metal_workshops", "view"],
  // Identity documents and the tick that buyers trust.
  ["*", /^\/workshops\/[^/]+\/(documents|verify)(\/|$)/, "metal_workshops", "manage"],
  ["*", /^\/workshops\//, "metal_workshops", "edit"],
  ["POST", /^\/place$/, "metal_workshops", "edit"],
  ["GET", /^\/item-media$/, "products", "view"],
  ["POST", /^\/item-media\//, "products", "edit"],
  ["GET", /^\/zones$/, "metal_zones", "view"],
  ["POST", /^\/zones$/, "metal_zones", "edit"],
  ["GET", /^\/commission$/, "metal_commission", "view"],
  ["POST", /^\/commission$/, "metal_commission", "edit"],
  ["GET", /^\/alerts$/, "metal_messages", "view"],
  ["GET", /^\/site-jobs$/, "metal_orders", "view"],
  ["POST", /^\/site-jobs\//, "metal_orders", "edit"],
]
const VENDOR_RULES: Rule[] = [
  ["GET", /^\/summary$/, "metal_orders", "view"],
  ["GET", /^\/orders(\/|$)/, "metal_orders", "view"],
  ["POST", /^\/orders\/[^/]+\/payments$/, "metal_payments", "edit"],
  // Whoever answers buyers about quotes also answers them about orders.
  ["POST", /^\/orders\/[^/]+\/messages$/, "metal_quotes", "edit"],
  ["POST", /^\/orders\//, "metal_orders", "edit"],
  ["POST", /^\/milestones\//, "metal_orders", "edit"],
  ["GET", /^\/disputes$/, "metal_problems", "view"],
  ["POST", /^\/disputes\//, "metal_problems", "edit"],
  ["GET", /^\/quote-requests$/, "metal_quotes", "view"],
  ["POST", /^\/quote-requests\/[^/]+\/messages$/, "metal_quotes", "edit"],
  ["POST", /^\/quote-requests\/[^/]+\/quote$/, "metal_quotes", "manage"],
  ["GET", /^\/pricing$/, "metal_prices", "view"],
  ["POST", /^\/pricing(\/|$)/, "metal_prices", "edit"],
  ["GET", /^\/site-services$/, "metal_prices", "view"],
  ["POST", /^\/site-services$/, "metal_prices", "edit"],
  ["GET", /^\/site-jobs$/, "metal_orders", "view"],
  ["POST", /^\/site-jobs\/[^/]+\/finish$/, "metal_payments", "edit"],
  ["POST", /^\/site-jobs\//, "metal_orders", "edit"],
  ["GET", /^\/profile$/, "metal_profile", "view"],
  ["POST", /^\/profile$/, "metal_profile", "edit"],
  ["POST", /^\/place$/, "metal_profile", "edit"],
  ["POST", /^\/uploads(\/video)?$/, "metal_orders", "view"],
]

/** What one of our own routes needs. `null` means the route has no rule, and it is then refused. */
export function needed(surface: "admin" | "vendor", method: string, url: string): { key: string; right: PermissionRight } | null {
  let path = url.split("?")[0]
  try {
    path = decodeURIComponent(path)
  } catch {
    return null
  }
  // Express matches paths in any case and with extra slashes, so compare the same way.
  path = path.toLowerCase().replace(/\/{2,}/g, "/").replace(/\/$/, "").replace(`/${surface}/metal`, "")
  const verb = method === "HEAD" ? "GET" : method
  const rule = (surface === "admin" ? ADMIN_RULES : VENDOR_RULES).find(([m, re]) => (m === "*" || m === verb) && re.test(path))
  return rule ? { key: rule[2], right: rule[3] } : null
}

export const allows = (map: PermissionMap | undefined, key: string, right: PermissionRight) => !!map?.[key] && RANK[map[key]] >= RANK[right]
