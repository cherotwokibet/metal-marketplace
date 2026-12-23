import { Card, Columns, Facts, greeting, kes, Load, Row, Stack, Stat, Stats, STATUS, type Status, Todo, useData, useMay, waited } from "@acme/panel-kit"
import { House } from "@medusajs/icons"
import { Button, Heading, Text } from "@medusajs/ui"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"
import { ROLES, type StaffRole } from "../../lib/roles"

export const config: RouteConfig = { label: "Today", icon: House, rank: 0 }

type Summary = {
  me: { name: string | null; role: StaffRole }
  to_confirm: { order_id: string; display_no: number; buyer_name: string; total: number; created_at: string }[]
  waiting_for_quote: { count: number; oldest: { id: string; display_id: number; item_type: string; buyer_name: string; created_at: string }[] }
  workshops_to_check: number; verified_workshops: number; open_disputes: number; counts: Record<Status, number>
  last_30_days: {
    orders: number; completed: number; sales: number; quote_requests: number; accepted_share: number | null; median_hours_to_first_quote: number | null
  }
}

function Today() {
  const query = useData<Summary>("summary")
  const go = useNavigate()
  const may = useMay()
  return (
    <Load query={query}>
      {(s) => {
        const month = s.last_30_days
        const moving = (["confirmed", "preparing", "ready_for_pickup", "out_for_delivery"] as Status[]).filter((x) => s.counts[x])
        return (
          <Stack gap={16}>
            <Stack gap={2}>
              <Heading level="h1">{greeting(s.me.name)}</Heading>
              <Text size="small" className="text-ui-fg-subtle">You're signed in as {ROLES[s.me.role].name.toLowerCase()}. {ROLES[s.me.role].scope}</Text>
            </Stack>
            <Stats>
              <Stat label="Orders to confirm" value={s.counts.placed} act={s.counts.placed > 0} note={s.counts.placed ? "Call these buyers" : "All caught up"} to="/metal-orders?status=placed" onOpen={go} />
              <Stat label="Open problems" value={s.open_disputes} act={s.open_disputes > 0} note={s.open_disputes ? "Waiting for a decision" : "None reported"} to={may("metal_problems") ? "/problems" : undefined} onOpen={go} />
              <Stat label="Missed deliveries" value={s.counts.delivery_failed} act={s.counts.delivery_failed > 0} note={s.counts.delivery_failed ? "Arrange another try" : "None"} to="/metal-orders?status=delivery_failed" onOpen={go} />
              <Stat label="Workshops to check" value={s.workshops_to_check} act={s.workshops_to_check > 0} note={`${s.verified_workshops} already checked`} to={may("metal_workshops") ? "/workshop-checks" : undefined} onOpen={go} />
              <Stat label="Sales, last 30 days" value={kes(month.sales)} note={`${month.completed} completed ${month.completed === 1 ? "order" : "orders"}`} to={may("metal_commission") ? "/commission" : undefined} onOpen={go} />
            </Stats>
            <Columns min={320}>
              <Todo title="Call to confirm" all="All to confirm" onAll={() => go("/metal-orders?status=placed")} rows={s.to_confirm} empty="Nothing to confirm. New orders show up here.">
                {(o) => (
                  <Row spread>
                    <Stack gap={0}><Text size="small" weight="plus">#{o.display_no} {o.buyer_name}</Text><Text size="small" className="text-ui-fg-subtle">{kes(o.total)}, waiting {waited(o.created_at)}</Text></Stack>
                    <Button size="small" variant="secondary" onClick={() => go(`/metal-orders/${o.order_id}`)}>Open<span className="sr-only"> order {o.display_no}</span></Button>
                  </Row>
                )}
              </Todo>
              <Card title="Quote requests with no reply" note={s.waiting_for_quote.count ? "Remind the workshops, or tell the buyer it will take longer." : undefined}>
                {s.waiting_for_quote.count ? (
                  <ul className="divide-y">
                    {s.waiting_for_quote.oldest.map((r) => (
                      <li key={r.id} className="py-3"><Text size="small" weight="plus">{r.item_type}</Text><Text size="small" className="text-ui-fg-subtle">{r.buyer_name}, waiting {waited(r.created_at)}</Text></li>
                    ))}
                  </ul>
                ) : <Text size="small" className="text-ui-fg-subtle">Every open request has at least one quote.</Text>}
              </Card>
              <Card title="In progress">
                {moving.length ? (
                  <Row>{moving.map((x) => <Button key={x} size="small" variant="secondary" onClick={() => go(`/metal-orders?status=${x}`)}>{STATUS[x].name} ({s.counts[x]})</Button>)}</Row>
                ) : <Text size="small" className="text-ui-fg-subtle">No orders are being made right now.</Text>}
              </Card>
              <Card title="Last 30 days">
                <Facts rows={[
                  ["Orders", month.orders], ["Quote requests", month.quote_requests],
                  ["Quotes accepted", month.accepted_share === null ? "No requests yet" : `${Math.round(month.accepted_share * 100)}%`],
                  ["Time to first quote", month.median_hours_to_first_quote === null ? "No quotes yet" : `${month.median_hours_to_first_quote} hours (typical)`],
                ]} />
              </Card>
            </Columns>
          </Stack>
        )
      }}
    </Load>
  )
}

export default withCall(Today)
