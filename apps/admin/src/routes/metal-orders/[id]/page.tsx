import { Card, Load, type OrderDetail, OrderWork, Row, useAction, useCall, useData, useMay } from "@acme/panel-kit"
import { Button, Text } from "@medusajs/ui"
import { Link, useParams } from "react-router-dom"
import { withCall } from "../../../lib/metal"

type Buyer = { id: string; refusals: number; is_blocked: boolean }

function Order() {
  const may = useMay()
  const { id } = useParams()
  const call = useCall()
  const act = useAction()
  const query = useData<{ order: OrderDetail; buyer: Buyer | null }>(`orders/${id}`)
  return (
    <Load query={query}>
      {({ order, buyer }) => (
        <OrderWork key={order.order_id} order={order} role="admin">
          {order.disputes.length > 0 && <Card title="Reported problems"><Link to="/problems" className="text-ui-fg-interactive">{order.disputes.length} on this order. Open problems</Link></Card>}
          {buyer && may("metal_orders", "edit") && (buyer.refusals > 0 || buyer.is_blocked) && (
            <Card title="About this buyer">
              <Row spread>
                <Text>{buyer.is_blocked ? "Blocked from ordering." : `Missed or refused ${buyer.refusals} ${buyer.refusals === 1 ? "delivery" : "deliveries"} before. Consider a deposit.`}</Text>
                <Button size="small" variant="secondary" isLoading={act.isPending}
                  onClick={() => act.mutate({ done: buyer.is_blocked ? "Buyer can order again" : "Buyer blocked", run: () => call(`buyers/${buyer.id}`, { is_blocked: !buyer.is_blocked }) })}>
                  {buyer.is_blocked ? "Let them order again" : "Block this buyer"}
                </Button>
              </Row>
            </Card>
          )}
        </OrderWork>
      )}
    </Load>
  )
}

export default withCall(Order)
