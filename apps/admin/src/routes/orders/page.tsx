import { Navigate } from "react-router-dom"

/** Signing in opens /orders. The built-in orders page isn't used in the pilot, so go to Today instead. */
export default function Orders() {
  return <Navigate to="/today" replace />
}
