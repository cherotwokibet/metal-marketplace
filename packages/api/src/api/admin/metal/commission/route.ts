import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { invoiceMonth } from "../../../../lib/commission"
import { parse } from "../../../../lib/errors"
import { commissionStatus } from "../../../../lib/schemas"
import { services } from "../../../../lib/services"
import { setCommissionStatusWorkflow } from "../../../../workflows/desk-admin"

/** Month-end: what each workshop collected and what it owes the marketplace. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const month = /^\d{4}-\d{2}$/.test(String(req.query.month)) ? String(req.query.month) : invoiceMonth(new Date())
  const { payments } = services(req.scope)
  // A day of slack each side, then the exact Nairobi month.
  const from = new Date(`${month}-01T00:00:00Z`)
  const window = { $gte: new Date(from.getTime() - 86_400_000), $lte: new Date(from.getTime() + 33 * 86_400_000) }
  const [entries, received] = await Promise.all([
    payments.listCommissionEntries({ invoice_month: month }, { take: 10_000 }),
    payments.listPaymentRecords({ received_at: window, voided_at: null }, { take: 50_000 }),
  ])
  const inMonth = received.filter((p) => invoiceMonth(new Date(p.received_at)) === month)
  const ids = [...new Set([...entries, ...inMonth].map((x) => x.seller_id))]
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = ids.length
    ? await query.graph({ entity: "seller", fields: ["id", "name"], filters: { id: ids } })
    : { data: [] }
  const sum = (xs: { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0)
  res.json({
    month,
    workshops: ids.map((id) => {
      const mine = entries.filter((e) => e.seller_id === id)
      // Work at a buyer's place carries its own id, not an order's.
      const visits = mine.filter((e) => e.order_id.startsWith("sjob_"))
      const cash = inMonth.filter((p) => p.seller_id === id)
      return {
        seller_id: id, name: (data as { id: string; name: string }[]).find((s) => s.id === id)?.name ?? id,
        orders: mine.length - visits.length, site_jobs: visits.length, sales: mine.reduce((n, e) => n + e.base_amount, 0),
        collected: {
          cash: sum(cash.filter((p) => p.method === "cash")), mpesa_till: sum(cash.filter((p) => p.method === "mpesa_till")),
          counter: sum(cash.filter((p) => p.method === "counter")), total: sum(cash),
        },
        commission: {
          due: sum(mine.filter((e) => e.status === "due")), invoiced: sum(mine.filter((e) => e.status === "invoiced")),
          paid: sum(mine.filter((e) => e.status === "paid")), total: sum(mine),
        },
      }
    }),
  })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await setCommissionStatusWorkflow(req.scope).run({ input: parse(commissionStatus, req.body) })
  res.json(result)
}
