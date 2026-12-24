import { readdirSync, readFileSync } from "fs"
import path from "path"
import type { PermissionDefinition } from "@mercurjs/types"
import { allows, effectiveRole, METAL_PERMISSIONS, needed, planRoleChange, staffPermissions, STAFF_ROLES, workshopPermissions } from "../access"

const core = (key: string, rights: PermissionDefinition["rights"] = ["view", "edit", "manage"]): PermissionDefinition => ({ key, group: key, surface: ["admin", "vendor"], rights })
const catalog = [...METAL_PERMISSIONS, core("orders"), core("orders.refunds", ["view", "edit"]), core("payments"), core("customers"), core("users"), core("api_keys"), core("products"), core("sellers"), core("members"), core("commission_lines", ["view"])]
const can = (role: (typeof STAFF_ROLES)[number], method: string, url: string) => {
  const need = needed("admin", method, url)
  return !!need && allows(staffPermissions(role, catalog), need.key, need.right)
}

describe("staff roles", () => {
  it("gives each role its own part of the work", () => {
    const table: [string, string, string][] = [
      ["GET", "/admin/metal/summary", "owner manager orders accounts"],
      ["POST", "/admin/metal/orders/o1/move", "owner manager orders"],
      ["POST", "/admin/metal/orders/o1/payments", "owner manager orders accounts"],
      ["POST", "/admin/metal/payments/p1/void", "owner manager accounts"],
      ["POST", "/admin/metal/disputes/d1/resolve", "owner manager orders"],
      ["GET", "/admin/metal/commission?month=2026-12", "owner manager accounts"],
      ["POST", "/admin/metal/commission", "owner manager accounts"],
      ["POST", "/admin/metal/zones", "owner manager"],
      ["GET", "/admin/metal/item-media", "owner manager orders accounts"],
      ["GET", "/admin/metal/site-jobs", "owner manager orders accounts"],
      ["POST", "/admin/metal/site-jobs/j1/answer", "owner manager orders"],
      ["POST", "/admin/metal/item-media/p1", "owner manager"],
      ["GET", "/admin/metal/workshops/s1/documents/0", "owner manager"],
      ["POST", "/admin/metal/workshops/s1/verify", "owner manager"],
      ["GET", "/admin/metal/staff", "owner manager"],
      ["POST", "/admin/metal/staff/u1", "owner"],
    ]
    for (const [method, url, who] of table) expect([url, STAFF_ROLES.filter((r) => can(r, method, url)).join(" ")]).toEqual([url, who])
  })
  it("keeps people and keys with the owner", () => {
    expect(staffPermissions("owner", catalog)).toMatchObject({ users: "manage", api_keys: "manage", commission_lines: "view" })
    expect(staffPermissions("manager", catalog)).toMatchObject({ users: "view", products: "manage" })
    for (const role of ["manager", "orders", "accounts"] as const) expect(staffPermissions(role, catalog).api_keys).toBeUndefined()
  })
  it("treats everyone as owner only until an owner is named", () => {
    expect(effectiveRole("a", [])).toBe("owner")
    expect(effectiveRole("b", [{ user_id: "a", role: "owner" }])).toBe("orders")
    expect(effectiveRole("a", [{ user_id: "a", role: "accounts" }])).toBe("accounts")
  })
  it("always leaves an owner", () => {
    expect(planRoleChange([], "a", "b", "manager")).toEqual([{ user_id: "a", role: "owner" }, { user_id: "b", role: "manager" }])
    const rows = [{ user_id: "a", role: "owner" }, { user_id: "b", role: "manager" }]
    expect(() => planRoleChange(rows, "a", "a", "orders")).toThrow("your own owner role")
    expect(() => planRoleChange([], "a", "a", "orders")).toThrow("your own owner role")
    expect(() => planRoleChange(rows, "b", "b", "owner")).toThrow("Only an owner")
    expect(() => planRoleChange(rows, "c", "b", "owner")).toThrow("Only an owner")
    expect(planRoleChange(rows, "a", "b", "owner")).toEqual([{ user_id: "b", role: "owner" }])
  })
})

describe("workshop roles", () => {
  const may = (role_id: string | null, method: string, path: string, is_owner = false) => {
    const need = needed("vendor", method, `/vendor/metal${path}`)
    return !!need && allows(workshopPermissions({ role_id, is_owner }, catalog), need.key, need.right)
  }
  it("lets the owner and administrators do everything", () => {
    for (const p of ["/orders/o1/move", "/pricing", "/profile", "/quote-requests/q1/quote"]) {
      expect(may(null, "POST", p, true)).toBe(true)
      expect(may("role_seller_administration", "POST", p)).toBe(true)
    }
  })
  it("limits the others", () => {
    expect(may("role_seller_order_management", "POST", "/orders/o1/move")).toBe(true)
    expect(may("role_seller_support", "POST", "/orders/o1/messages")).toBe(true)
    expect(may("role_seller_support", "POST", "/orders/o1/job-sheet")).toBe(false)
    expect(may("role_seller_accounting", "POST", "/orders/o1/messages")).toBe(false)
    expect(may("role_seller_order_management", "POST", "/site-jobs/j1/finish")).toBe(true)
    expect(may("role_seller_support", "POST", "/site-jobs/j1/offer")).toBe(false)
    expect(may("role_seller_accounting", "POST", "/site-jobs/j1/offer")).toBe(false)
    expect(may("role_seller_inventory_management", "POST", "/site-services")).toBe(true)
    expect(may("role_seller_order_management", "POST", "/site-services")).toBe(false)
    expect(may("role_seller_order_management", "POST", "/pricing/x")).toBe(false)
    expect(may("role_seller_inventory_management", "POST", "/pricing/x")).toBe(true)
    expect(may("role_seller_inventory_management", "POST", "/orders/o1/payments")).toBe(false)
    expect(may("role_seller_support", "POST", "/quote-requests/q1/messages")).toBe(true)
    expect(may("role_seller_support", "POST", "/quote-requests/q1/quote")).toBe(false)
    expect(may("role_seller_accounting", "POST", "/profile")).toBe(false)
    expect(may("something_new", "GET", "/orders")).toBe(false)
  })
})

describe("the platform's own order pages", () => {
  it("are closed to every workshop role, the owner included", () => {
    for (const role_id of ["role_seller_administration", "role_seller_order_management", "role_seller_accounting", "role_seller_support"]) {
      for (const is_owner of [true, false]) {
        const map = workshopPermissions({ role_id, is_owner }, catalog)
        for (const key of ["orders", "orders.refunds", "payments", "customers"]) expect([role_id, key, map[key]]).toEqual([role_id, key, undefined])
      }
    }
  })
  it("can be looked at by staff but not changed", () => {
    for (const role of STAFF_ROLES) {
      const map = staffPermissions(role, catalog)
      expect([role, map.orders, map["orders.refunds"]]).toEqual([role, "view", undefined])
    }
  })
})

describe("route rules", () => {
  it("covers every route we have", () => {
    for (const surface of ["admin", "vendor"] as const) {
      const root = path.join(__dirname, `../../api/${surface}/metal`)
      const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith("route.ts"))
      expect(files.length).toBeGreaterThan(5)
      for (const file of files) {
        for (const [, method] of readFileSync(path.join(root, file), "utf8").matchAll(/export async function (GET|POST|DELETE)/g)) {
          const url = `/${surface}/metal/${path.dirname(file).replace(/\[\w+\]/g, "x1")}`
          expect([method, url, !!needed(surface, method, url)]).toEqual([method, url, true])
        }
      }
    }
  })
  it("isn't fooled by the way an address is written", () => {
    expect(needed("admin", "POST", "/ADMIN//metal/Zones/?a=1")).toEqual({ key: "metal_zones", right: "edit" })
    expect(needed("admin", "POST", "/admin/metal/%7Aones")).toEqual({ key: "metal_zones", right: "edit" })
    expect(needed("admin", "GET", "/admin/metal/new-page")).toBeNull()
    expect(needed("admin", "DELETE", "/admin/metal/zones")).toBeNull()
  })
})
