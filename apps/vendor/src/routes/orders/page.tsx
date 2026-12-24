import type { RouteHandle } from "@mercurjs/dashboard-sdk"
import { Navigate } from "react-router-dom"

/** Workshops may not open the built-in orders, so this redirect must not ask for that permission. */
export const handle: RouteHandle = { permissions: [] }

/** The built-in orders page isn't used in the pilot, so go to Today instead. */
export default function Orders() {
  return <Navigate to="/today" replace />
}
