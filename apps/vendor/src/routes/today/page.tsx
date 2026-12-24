import { type Agreement, AgreementBadge, Card, DayBars, Facts, greeting, kes, Line, ListCard, type ListedJob, Load, OrderStatus, Progress, SITE_NAMES, SiteBadge, Stack, Stages, Stat, Stats, type Status, TwoColumns, useData, useMay, visitDay, Waiting } from "@acme/panel-kit"
import { CurrencyDollar, DocumentText, ExclamationCircle, House, ShoppingCart, Tag } from "@medusajs/icons"
import { Button, Heading } from "@medusajs/ui"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Today", icon: House, rank: 0 }

type Order = { order_id: string; display_no: number; status: Status; total: number; created_at: string; agreement?: Agreement }
type Summary = {
  verified: boolean; rating: { average: number; count: number } | null; counts: Partial<Record<Status, number>>
  to_start: Order[]; in_hand: Order[]; to_reply: (Order & { waiting_since: string })[]
  to_quote: { count: number; oldest: { id: string; item_type: string; quantity: number; created_at: string }[] }
  site_to_price: ListedJob[]; site_booked: ListedJob[]
  problems_to_answer: number; items_without_price: number; still_to_collect: number; commission_owed: number
  on_open_orders: { expected: number; received: number }; sales_by_day: { day: string; value: number }[]
  last_30_days: { completed: number; sales: number }
}

function Today() {
  const query = useData<Summary>("summary")
  const go = useNavigate()
  const may = useMay()
  const order = (o: Order) => <Line code={`#${o.display_no}`} title={kes(o.total)} note={<><OrderStatus status={o.status} /> {o.agreement && <AgreementBadge order={{ status: o.status, agreement: o.agreement }} />}</>} end={<Waiting since={o.created_at} />} onOpen={() => go(`/metal-orders/${o.order_id}`)} />
  return (
    <Load query={query}>
      {(s) => (
        <Stack gap={16}>
          <Heading level="h1">{greeting(null)}</Heading>
          {!s.verified && <Card title="We still need to check your workshop" note="Buyers can't see your items yet. Fill in Workshop details, and we'll call you to arrange a visit." action={may("metal_profile") && <Button size="small" onClick={() => go("/workshop-profile")}>Open workshop details</Button>} />}
          <Stats>
            <Stat icon={<ShoppingCart />} label="Orders to start" value={s.counts.confirmed ?? 0} act={!!s.counts.confirmed} note={s.counts.confirmed ? "Confirmed by the buyer" : "None waiting"} to="/metal-orders" onOpen={go} />
            {may("metal_quotes") && <Stat icon={<DocumentText />} label="Quotes to send" value={s.to_quote.count} act={s.to_quote.count > 0} note={s.to_quote.count ? "The first good price often wins" : "All answered"} to="/quote-requests" onOpen={go} />}
            <Stat icon={<ExclamationCircle />} label="Problems to answer" value={s.problems_to_answer} act={s.problems_to_answer > 0} note={s.problems_to_answer ? "Reply within 48 hours" : "None reported"} to="/metal-orders" onOpen={go} />
            <Stat icon={<CurrencyDollar />} label="Still to collect" value={kes(s.still_to_collect)} note="On open orders" to="/metal-orders" onOpen={go} />
            {may("metal_prices", "edit") && s.items_without_price > 0 && <Stat icon={<Tag />} label="Items without a price" value={s.items_without_price} act note="Hidden from buyers" to="/item-prices" onOpen={go} />}
          </Stats>
          <TwoColumns>
            <>
              {s.to_reply.length > 0 && (
                <ListCard title="Buyers waiting for a reply" rows={s.to_reply} empty="">
                  {(o) => <Line code={`#${o.display_no}`} title="New message" note={<OrderStatus status={o.status} />} end={<Waiting since={o.waiting_since} />} onOpen={() => go(`/metal-orders/${o.order_id}`)} />}
                </ListCard>
              )}
              <ListCard title="Start these" note="Confirmed with the buyer. Where it says so, agree the job sheet before you cut." all="All orders" onAll={() => go("/metal-orders")} rows={s.to_start} empty="No new orders. They show up here once we've confirmed them with the buyer.">{order}</ListCard>
              {may("metal_quotes") && (
                <ListCard title="Send a price" note="The first good price often wins." all="All requests" onAll={() => go("/quote-requests")} rows={s.to_quote.oldest} empty="No requests are waiting for you.">
                  {(r) => <Line code={`${r.quantity} ×`} title={r.item_type} end={<Waiting since={r.created_at} />} onOpen={() => go("/quote-requests")} />}
                </ListCard>
              )}
              {s.site_to_price.length > 0 && (
                <ListCard title="Buyers asking for work at their place" note="Send a price and a day." all="Installation and repairs" onAll={() => go("/site-work")} rows={s.site_to_price} empty="">
                  {(j) => <Line code={`#${j.order.display_no}`} title={SITE_NAMES[j.kind]} note={j.covers} end={<Waiting since={j.created_at} />} onOpen={() => go("/site-work")} />}
                </ListCard>
              )}
              {s.site_booked.length > 0 && (
                <ListCard title="Visits to make" all="Installation and repairs" onAll={() => go("/site-work")} rows={s.site_booked} empty="">
                  {(j) => <Line code={`#${j.order.display_no}`} title={SITE_NAMES[j.kind]} note={j.site_address} end={j.visit_on ? visitDay(j.visit_on) : <SiteBadge job={j} />} onOpen={() => go("/site-work")} />}
                </ListCard>
              )}
              <Progress title="Money on open orders" note="What buyers have paid so far" done={s.on_open_orders.received} total={s.on_open_orders.expected} doneText={`${kes(s.on_open_orders.received)} received`} leftText={`${kes(s.still_to_collect)} still to collect`} />
              <DayBars title="Sales each day" note={`${kes(s.last_30_days.sales)} in the last 30 days`} days={s.sales_by_day} say={kes} />
            </>
            <>
              <Stages title="Where your orders are" counts={s.counts} onOpen={() => go("/metal-orders")} />
              <ListCard title="On the go" rows={s.in_hand} empty="Nothing is being made right now.">{order}</ListCard>
              <Card title="How it's going">
                <Facts rows={[
                  ["Completed orders", s.last_30_days.completed],
                  ["Your rating", s.rating ? `★ ${s.rating.average} from ${s.rating.count} ${s.rating.count === 1 ? "review" : "reviews"}` : "No reviews yet"],
                  ["Commission you owe", kes(s.commission_owed)],
                ]} />
              </Card>
            </>
          </TwoColumns>
        </Stack>
      )}
    </Load>
  )
}

export default withCall(Today)
