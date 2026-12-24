import { Card, Facts, Field, kes, Load, Row, Stack, useAction, useCall, useData, Columns } from "@acme/panel-kit"
import { CurrencyDollar } from "@medusajs/icons"
import { Button, Input, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Money and commission", icon: CurrencyDollar, group: "office", rank: 5, permissions: ["metal_commission:view"] }
export const handle: RouteHandle = { permissions: "metal_commission:view" }

type Report = {
  month: string
  workshops: {
    seller_id: string; name: string; orders: number; site_jobs: number; sales: number
    collected: { cash: number; mpesa_till: number; counter: number; total: number }
    commission: { due: number; invoiced: number; paid: number; total: number }
  }[]
}
const thisMonth = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit" }).format(new Date())

function Commission() {
  const call = useCall()
  const act = useAction()
  const [month, setMonth] = useState(thisMonth)
  const query = useData<Report>(`commission?month=${month}`)
  const mark = (seller_id: string, status: "invoiced" | "paid") =>
    act.mutate({ done: status === "paid" ? "Marked as paid" : "Marked as invoiced", run: () => call("commission", { seller_id, month, status }) })

  function download(report: Report) {
    const rows = [
      ["Workshop", "Orders", "Installation and repairs", "Sales", "Cash", "M-Pesa till", "Counter", "Total collected", "Commission", "Not invoiced", "Invoiced", "Paid"],
      ...report.workshops.map((w) => [
        // A leading =, +, - or @ would run as a formula in Excel.
        w.name.replace(/^([=+\-@])/, "'$1"), w.orders, w.site_jobs, w.sales, w.collected.cash, w.collected.mpesa_till, w.collected.counter, w.collected.total,
        w.commission.total, w.commission.due, w.commission.invoiced, w.commission.paid,
      ]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n")
    const link = document.createElement("a")
    link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" }))
    link.download = `commission-${report.month}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <Stack>
      <Card title="Money and commission" note="What each workshop collected from buyers and what it owes us.">
        <Stack>
          <Field label="Month"><Input type="month" value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Field>
          <Row><Button size="small" variant="secondary" disabled={!query.data?.workshops.length} onClick={() => download(query.data!)}>Download for Excel</Button></Row>
        </Stack>
      </Card>
      <Load query={query}>
        {({ workshops }) => workshops.length ? workshops.map((w) => (
          <Card key={w.seller_id} title={w.name} action={
            <Row>
              {w.commission.due > 0 && <Button size="small" variant="secondary" isLoading={act.isPending} onClick={() => mark(w.seller_id, "invoiced")}>Mark as invoiced</Button>}
              {w.commission.invoiced > 0 && <Button size="small" isLoading={act.isPending} onClick={() => mark(w.seller_id, "paid")}>Mark as paid</Button>}
            </Row>}>
            <Columns min={260}>
              <Facts rows={[["Completed orders", w.orders], ["Installation and repairs", w.site_jobs], ["Sales", kes(w.sales)], ["Cash", kes(w.collected.cash)], ["M-Pesa till", kes(w.collected.mpesa_till)], ["At the counter", kes(w.collected.counter)], ["Total collected", kes(w.collected.total)]]} />
              <div style={{ alignSelf: "start" }}><Facts rows={[["Commission", kes(w.commission.total)], ["Not invoiced", kes(w.commission.due)], ["Invoiced", kes(w.commission.invoiced)], ["Paid", kes(w.commission.paid)]]} /></div>
            </Columns>
          </Card>
        )) : <Card title="Nothing this month"><Text>Payments and completed orders show up here.</Text></Card>}
      </Load>
    </Stack>
  )
}

export default withCall(Commission)
