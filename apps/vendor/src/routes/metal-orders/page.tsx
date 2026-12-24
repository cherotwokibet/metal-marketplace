import { Card, type Dispute, Field, Form, Load, type OrderRow, OrderTable, Photos, Stack, useAction, useCall, useData, useForm, useMay } from "@acme/panel-kit"
import { ShoppingCart } from "@medusajs/icons"
import { Button, Text, Textarea } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "My orders", icon: ShoppingCart, group: "work", rank: 1, permissions: ["metal_orders:view"] }
export const handle: RouteHandle = { permissions: "metal_orders:view" }

function Orders() {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  const orders = useData<{ orders: OrderRow[] }>("orders")
  const problems = useData<{ disputes: Dispute[] }>("disputes")
  const closed = (o: OrderRow) => o.status === "completed" || o.status === "cancelled"
  return (
    <Stack>
      {problems.data?.disputes.filter((d) => d.status === "open").map((d) => <Problem key={d.id} dispute={d} onOpen={() => navigate(`/metal-orders/${d.order_id}`)} />)}
      <Card title={all ? "All orders" : "Orders to work on"} note="Orders show up here once we've confirmed them with the buyer."
        action={<Button size="small" variant="secondary" aria-pressed={all} onClick={() => setAll(!all)}>{all ? "Only open orders" : "Show finished orders too"}</Button>}>
        <Load query={orders}>
          {({ orders: rows }) => <OrderTable orders={all ? rows : rows.filter((o) => !closed(o))} onOpen={(id) => navigate(`/metal-orders/${id}`)} empty="No open orders right now." />}
        </Load>
      </Card>
    </Stack>
  )
}

function Problem({ dispute: d, onOpen }: { dispute: Dispute; onOpen: () => void }) {
  const may = useMay()
  const call = useCall()
  const act = useAction()
  const f = useForm({ reply: "" })
  return (
    <Card title="A buyer reported a problem" note={d.workshop_reply ? "You've replied. Marketplace staff will decide." : "Reply within 48 hours."} action={<Button size="small" variant="secondary" onClick={onOpen}>Open the order</Button>}>
      <Stack>
        <Text>{d.reason}</Text><Photos urls={d.photos} />
        {d.workshop_reply ? <Text>You said: {d.workshop_reply}</Text> : may("metal_problems", "edit") && (
          <Form submit="Send reply" busy={act.isPending} onSubmit={() => act.mutate({ done: "Reply sent", run: () => call(`disputes/${d.id}/reply`, { workshop_reply: f.values.reply }) })}>
            <Field label="Your reply"><Textarea {...f.bind("reply")} required /></Field>
          </Form>
        )}
      </Stack>
    </Card>
  )
}

export default withCall(Orders)
