import { Card, DayBars, Facts, greeting, kes, Line, ListCard, type ListedJob, Load, Progress, SITE_NAMES, SiteBadge, Stack, Stages, Stat, Stats, type Status, TwoColumns, useData, useMay, Waiting } from "@acme/panel-kit"
import { BuildingStorefront, CurrencyDollar, ExclamationCircle, House, Phone, TruckFast } from "@medusajs/icons"
import { Heading, Text } from "@medusajs/ui"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"
import { ROLES, type StaffRole } from "../../lib/roles"

export const config: RouteConfig = { label: "Today", icon: House, rank: 0 }

type Summary = {
  me: { name: string | null; role: StaffRole }
  to_confirm: { order_id: string; display_no: number; buyer_name: string; total: number; created_at: string }[]
  to_reply: { order_id: string; display_no: number; buyer_name: string; waiting_since: string }[]
  site_waiting: ListedJob[]
  waiting_for_quote: { count: number; oldest: { id: string; display_id: number; item_type: string; buyer_name: string; created_at: string }[] }
  workshops_to_check: number; verified_workshops: number; open_disputes: number; counts: Record<Status, number>
  money: { expected: number; received: number }; orders_by_day: { day: string; value: number }[]; top_workshops: { id: string; name: string; total: number; orders: number }[]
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
        return (
          <Stack gap={16}>
            <Stack gap={2}>
              <Heading level="h1">{greeting(s.me.name)}</Heading>
              <Text size="small" className="text-ui-fg-subtle">You're signed in as {ROLES[s.me.role].name.toLowerCase()}. {ROLES[s.me.role].scope}</Text>
            </Stack>
            <Stats>
              <Stat icon={<Phone />} label="Orders to confirm" value={s.counts.placed} act={s.counts.placed > 0} note={s.counts.placed ? "Call these buyers" : "All caught up"} to="/metal-orders?status=placed" onOpen={go} />
              <Stat icon={<ExclamationCircle />} label="Open problems" value={s.open_disputes} act={s.open_disputes > 0} note={s.open_disputes ? "Waiting for a decision" : "None reported"} to={may("metal_problems") ? "/problems" : undefined} onOpen={go} />
              <Stat icon={<TruckFast />} label="Missed deliveries" value={s.counts.delivery_failed} act={s.counts.delivery_failed > 0} note={s.counts.delivery_failed ? "Arrange another try" : "None"} to="/metal-orders?status=delivery_failed" onOpen={go} />
              <Stat icon={<BuildingStorefront />} label="Workshops to check" value={s.workshops_to_check} act={s.workshops_to_check > 0} note={`${s.verified_workshops} already checked`} to={may("metal_workshops") ? "/workshop-checks" : undefined} onOpen={go} />
              <Stat icon={<CurrencyDollar />} label="Sales, last 30 days" value={kes(month.sales)} note={`${month.completed} completed ${month.completed === 1 ? "order" : "orders"}`} to={may("metal_commission") ? "/commission" : undefined} onOpen={go} />
            </Stats>
            <TwoColumns>
              <>
                <ListCard title="Call to confirm" note="Oldest first. The workshop starts only after your call." all="All to confirm" onAll={() => go("/metal-orders?status=placed")} rows={s.to_confirm} empty="Nothing to confirm. New orders show up here.">
                  {(o) => <Line code={`#${o.display_no}`} title={o.buyer_name} note={kes(o.total)} end={<Waiting since={o.created_at} />} onOpen={() => go(`/metal-orders/${o.order_id}`)} />}
                </ListCard>
                <ListCard title="Buyers waiting for a reply" note="The workshop can answer too." rows={s.to_reply} empty="Every buyer has an answer.">
                  {(o) => <Line code={`#${o.display_no}`} title={o.buyer_name} end={<Waiting since={o.waiting_since} />} onOpen={() => go(`/metal-orders/${o.order_id}`)} />}
                </ListCard>
                {s.site_waiting.length > 0 && (
                  <ListCard title="Installation and repairs to settle" note="Remind the workshop to send a price, or call the buyer for an answer." all="All work" onAll={() => go("/site-work")} rows={s.site_waiting} empty="">
                    {(j) => <Line code={`#${j.order.display_no}`} title={SITE_NAMES[j.kind]} note={<>{j.order.buyer_name} <SiteBadge job={j} /></>} end={<Waiting since={j.created_at} />} onOpen={() => go("/site-work")} />}
                  </ListCard>
                )}
                <Progress title="Money received" note="Confirmed orders from the last 30 days" done={s.money.received} total={s.money.expected} doneText={`${kes(s.money.received)} received`} leftText={`${kes(Math.max(0, s.money.expected - s.money.received))} still to come`} />
                <DayBars title="Orders each day" note={`${month.orders} in the last 30 days`} days={s.orders_by_day} say={(n) => `${n} ${n === 1 ? "order" : "orders"}`} />
              </>
              <>
                <Stages title="Where orders are" counts={s.counts} onOpen={(x) => go(`/metal-orders?status=${x}`)} />
                <ListCard title="Quote requests with no reply" note="Remind the workshops, or tell the buyer it will take longer." rows={s.waiting_for_quote.oldest} empty="Every open request has at least one quote.">
                  {(r) => <Line title={r.item_type} note={r.buyer_name} end={<Waiting since={r.created_at} />} />}
                </ListCard>
                <ListCard title="Top workshops" note="By completed orders in the last 30 days" rows={s.top_workshops} empty="No completed orders in the last 30 days.">
                  {(w) => <Line face={w.name} title={w.name} note={`${w.orders} ${w.orders === 1 ? "order" : "orders"}`} end={kes(w.total)} />}
                </ListCard>
                <Card title="Quotes, last 30 days">
                  <Facts rows={[
                    ["Requests", month.quote_requests],
                    ["Accepted", month.accepted_share === null ? "No requests yet" : `${Math.round(month.accepted_share * 100)}%`],
                    ["First quote after", month.median_hours_to_first_quote === null ? "No quotes yet" : month.median_hours_to_first_quote < 1 ? "Less than an hour" : `${month.median_hours_to_first_quote} hours (typical)`],
                  ]} />
                </Card>
              </>
            </TwoColumns>
          </Stack>
        )
      }}
    </Load>
  )
}

export default withCall(Today)
