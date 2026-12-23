import { Card, type OrderRow, OrderTable, Row, Stack, Load, STATUS, type Status, useData } from "@acme/panel-kit"
import { ShoppingCart } from "@medusajs/icons"
import { Button, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useNavigate, useSearchParams } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Orders to work", icon: ShoppingCart, group: "work", rank: 1, permissions: ["metal_orders:view"] }
export const handle: RouteHandle = { permissions: "metal_orders:view" }

type Summary = { counts: Record<Status, number> }
const PAGE = 50

function Orders() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get("status") ?? "placed"
  const offset = Number(params.get("offset")) || 0
  const summary = useData<Summary>("summary")
  const orders = useData<{ orders: OrderRow[]; count: number }>(`orders?status=${status}&offset=${offset}`)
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
    </Stack>
  )
}

export default withCall(Orders)
