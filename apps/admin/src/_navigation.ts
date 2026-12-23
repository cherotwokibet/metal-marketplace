import { Star } from "@medusajs/icons"
import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/** The pilot takes no online payment and holds no stock, so these built-in pages would only show wrong states. */
const NOT_IN_PILOT = [
  "orders", "payouts", "payout-accounts", "promotions", "campaigns", "price-lists", "inventory", "reservations", "customer-groups", "settings/commissions",
] as const

/** Our own pages come first, because the first page in the list is where people land. */
export default defineNavigationConfig({
  groups: [{ id: "catalogue", label: "Shop and people", rank: 0 }],
  items: [
    ...NOT_IN_PILOT.map((id) => ({ id, hidden: true })),
    { id: "products", group: "catalogue", rank: 10 }, { id: "stores", group: "catalogue", rank: 11 }, { id: "customers", group: "catalogue", rank: 12 }, { id: "reviews", group: "catalogue", nested: null, rank: 13, label: "Reviews to check", icon: Star },
  ],
})
