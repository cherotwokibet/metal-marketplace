import { Card, type OrderRow, OrderTable, Row, Stack, Load, STATUS, type Status, useData, kes, Facts, Columns } from "@acme/panel-kit"
import { ShoppingCart } from "@medusajs/icons"
import { Button, Text } from "@medusajs/ui"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { useNavigate, useSearchParams } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Orders to work", icon: ShoppingCart, rank: 0 }

type Summary = {
  counts: Record<Status, number>; open_disputes: number; verified_workshops: number
  last_30_days: {
    orders: number; completed: number; sales: number; quote_requests: number; accepted_share: number | null; median_hours_to_first_quote: number | null
  }
}
const PAGE = 50

function Orders() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get("status") ?? "placed"
  const offset = Number(params.get("offset")) || 0
  const summary = useData<Summary>("summary")
  const orders = useData<{ orders: OrderRow[]; count: number }>(`orders?status=${status}&offset=${offset}`)
  const month = summary.data?.last_30_days
  return (
    <Stack>
      <Card title={status === "placed" ? "Orders to confirm" : "Orders"} note={status === "placed" ? "Oldest first. Call each buyer before the workshop starts." : undefined}>
        <Stack>
          <Row>
            {(Object.keys(STATUS) as Status[]).map((s) => (
              <Button key={s} size="small" variant={s === status ? "primary" : "secondary"} aria-pressed={s === status} onClick={() => setParams({ status: s })}>
                {STATUS[s].name}{summary.data ? ` (${summary.data.counts[s] ?? 0})` : ""}
              </Button>
            ))}
            <Button size="small" variant={status === "all" ? "primary" : "secondary"} aria-pressed={status === "all"} onClick={() => setParams({ status: "all" })}>All</Button>
          </Row>
          <Load query={orders}>
            {({ orders: rows, count }) => (
              <>
                <OrderTable orders={rows} onOpen={(id) => navigate(`/metal-orders/${id}`)} empty={status === "placed" ? "Nothing to confirm. New orders show up here." : "No orders here."} />
                {count > PAGE && (
                  <Row spread>
                    <Button size="small" variant="secondary" disabled={!offset} onClick={() => setParams({ status, offset: String(Math.max(0, offset - PAGE)) })}>Previous</Button>
                    <Text size="small">{offset + 1} to {Math.min(offset + PAGE, count)} of {count}</Text>
                    <Button size="small" variant="secondary" disabled={offset + PAGE >= count} onClick={() => setParams({ status, offset: String(offset + PAGE) })}>Next</Button>
                  </Row>
                )}
              </>
            )}
          </Load>
        </Stack>
      </Card>
      {month && (
        <Card title="Last 30 days">
          <Columns min={260}>
            <Facts rows={[["Orders", month.orders], ["Completed", month.completed], ["Sales", kes(month.sales)], ["Open problems", summary.data!.open_disputes]]} />
            <Facts rows={[
              ["Quote requests", month.quote_requests],
              ["Accepted", month.accepted_share === null ? "No requests yet" : `${Math.round(month.accepted_share * 100)}%`],
              ["Time to first quote", month.median_hours_to_first_quote === null ? "No quotes yet" : `${month.median_hours_to_first_quote} hours (typical)`],
              ["Verified workshops", summary.data!.verified_workshops],
            ]} />
          </Columns>
        </Card>
      )}
    </Stack>
  )
}

export default withCall(Orders)
