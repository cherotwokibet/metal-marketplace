import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/** Online payment and stock aren't in the pilot, and "Item prices and sizes" replaces the offers page. */
const NOT_IN_PILOT = [
  "orders", "payouts", "promotions", "campaigns", "price-lists", "inventory", "reservations", "customers", "customer-groups", "offers",
] as const

export default defineNavigationConfig({
  items: [
    ...NOT_IN_PILOT.map((id) => ({ id, hidden: true })),
    { id: "products", rank: 10 }, { id: "reviews", rank: 11 },
  ],
})
