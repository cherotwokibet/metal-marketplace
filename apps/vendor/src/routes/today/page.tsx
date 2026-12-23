import { Card, Columns, Facts, greeting, kes, Load, OrderStatus, Row, Stack, Stat, Stats, type Status, Todo, useData, useMay, waited } from "@acme/panel-kit"
import { House } from "@medusajs/icons"
import { Button, Heading, Text } from "@medusajs/ui"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Today", icon: House, rank: 0 }

type Order = { order_id: string; display_no: number; status: Status; total: number; created_at: string }
type Summary = {
  verified: boolean; rating: { average: number; count: number } | null; counts: Partial<Record<Status, number>>
  to_start: Order[]; in_hand: Order[]
  to_quote: { count: number; oldest: { id: string; item_type: string; quantity: number; created_at: string }[] }
  problems_to_answer: number; items_without_price: number; still_to_collect: number; commission_owed: number
  last_30_days: { completed: number; sales: number }
}

function Today() {
  const query = useData<Summary>("summary")
  const go = useNavigate()
  const may = useMay()
  const order = (o: Order) => (
    <Row spread>
      <Stack gap={0}><Row><Text size="small" weight="plus">Order #{o.display_no}</Text><OrderStatus status={o.status} /></Row><Text size="small" className="text-ui-fg-subtle">{kes(o.total)}</Text></Stack>
      <Button size="small" variant="secondary" onClick={() => go(`/metal-orders/${o.order_id}`)}>Open<span className="sr-only"> order {o.display_no}</span></Button>
    </Row>
  )
  return (
    <Load query={query}>
      {(s) => (
        <Stack gap={16}>
          <Heading level="h1">{greeting(null)}</Heading>
          {!s.verified && <Card title="We still need to check your workshop" note="Buyers can't see your items yet. Fill in Workshop details, and we'll call you to arrange a visit." action={may("metal_profile") && <Button size="small" onClick={() => go("/workshop-profile")}>Open workshop details</Button>} />}
          <Stats>
            <Stat label="Orders to start" value={s.counts.confirmed ?? 0} act={!!s.counts.confirmed} note={s.counts.confirmed ? "Confirmed by the buyer" : "None waiting"} to="/metal-orders" onOpen={go} />
            {may("metal_quotes") && <Stat label="Quotes to send" value={s.to_quote.count} act={s.to_quote.count > 0} note={s.to_quote.count ? "The first good price often wins" : "All answered"} to="/quote-requests" onOpen={go} />}
            <Stat label="Problems to answer" value={s.problems_to_answer} act={s.problems_to_answer > 0} note={s.problems_to_answer ? "Reply within 48 hours" : "None reported"} to="/metal-orders" onOpen={go} />
            <Stat label="Still to collect" value={kes(s.still_to_collect)} note="On open orders" to="/metal-orders" onOpen={go} />
            {may("metal_prices", "edit") && s.items_without_price > 0 && <Stat label="Items without a price" value={s.items_without_price} act note="Hidden from buyers" to="/item-prices" onOpen={go} />}
          </Stats>
          <Columns min={320}>
            <Todo title="Start these" all="All orders" onAll={() => go("/metal-orders")} rows={s.to_start} empty="No new orders. They show up here once we've confirmed them with the buyer.">{order}</Todo>
            <Todo title="On the go" all="All orders" onAll={() => go("/metal-orders")} rows={s.in_hand} empty="Nothing is being made right now.">{order}</Todo>
            {may("metal_quotes") && (
              <Todo title="Send a price" all="All requests" onAll={() => go("/quote-requests")} rows={s.to_quote.oldest} empty="No requests are waiting for you.">
                {(r) => <Row spread><Stack gap={0}><Text size="small" weight="plus">{r.quantity} × {r.item_type}</Text><Text size="small" className="text-ui-fg-subtle">Waiting {waited(r.created_at)}</Text></Stack><Button size="small" variant="secondary" onClick={() => go("/quote-requests")}>Open<span className="sr-only"> {r.item_type}</span></Button></Row>}
              </Todo>
            )}
            <Card title="How it's going">
              <Facts rows={[
                ["Sales, last 30 days", kes(s.last_30_days.sales)], ["Completed orders", s.last_30_days.completed],
                ["Your rating", s.rating ? `★ ${s.rating.average} from ${s.rating.count} ${s.rating.count === 1 ? "review" : "reviews"}` : "No reviews yet"],
                ["Commission you owe", kes(s.commission_owed)],
              ]} />
            </Card>
          </Columns>
        </Stack>
      )}
    </Load>
  )
}

export default withCall(Today)
