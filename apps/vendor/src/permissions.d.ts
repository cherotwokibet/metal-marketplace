import "@mercurjs/dashboard-sdk"

/** Our own permissions, next to the platform's. They are defined in packages/api/src/lib/access.ts. */
declare module "@mercurjs/dashboard-sdk" {
  interface PermissionKeys {
    metal_orders: true
    metal_payments: true
    metal_problems: true
    metal_quotes: true
    metal_prices: true
    metal_profile: true
  }
}
