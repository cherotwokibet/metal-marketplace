import { Star } from "@medusajs/icons"
import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/** The pilot takes no online payment and holds no stock, so these built-in pages would only show wrong states. */
const NOT_IN_PILOT = [
  "orders", "payouts", "payout-accounts", "promotions", "campaigns", "price-lists", "inventory", "reservations", "customer-groups", "settings/commissions",
] as const

export default defineNavigationConfig({
  items: [
    ...NOT_IN_PILOT.map((id) => ({ id, hidden: true })),
    { id: "products", rank: 10 }, { id: "stores", rank: 11 }, { id: "customers", rank: 12 }, { id: "reviews", nested: null, rank: 13, label: "Reviews to check", icon: Star },
  ],
})
