import { Load, type OrderDetail, OrderWork, useData } from "@acme/panel-kit"
import { useParams } from "react-router-dom"
import { withCall } from "../../../lib/metal"

function Order() {
  const { id } = useParams()
  const query = useData<{ order: OrderDetail }>(`orders/${id}`)
  return <Load query={query}>{({ order }) => <OrderWork key={order.order_id} order={order} role="vendor" />}</Load>
}

export default withCall(Order)
