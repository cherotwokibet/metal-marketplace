import { defineNavigationConfig } from "@mercurjs/dashboard-sdk"

/** Online payment and stock aren't in the pilot, and "Item prices and sizes" replaces the offers page. */
const NOT_IN_PILOT = [
  "orders", "payouts", "promotions", "campaigns", "price-lists", "inventory", "reservations", "customers", "customer-groups", "offers",
] as const

/** Our own pages come first, because the first page in the list is where people land. */
export default defineNavigationConfig({
  groups: [{ id: "work", label: "Orders", rank: 0 }, { id: "catalogue", label: "My workshop", rank: 1 }],
  items: [
    ...NOT_IN_PILOT.map((id) => ({ id, hidden: true })),
    { id: "products", group: "catalogue", rank: 10 }, { id: "reviews", group: "catalogue", rank: 11 },
  ],
})
