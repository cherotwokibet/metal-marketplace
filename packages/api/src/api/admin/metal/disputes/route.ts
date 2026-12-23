import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { services } from "../../../../lib/services"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { desk } = services(req.scope)
  const disputes = await desk.listDisputes({}, { order: { status: "ASC", created_at: "ASC" }, take: 200 })
  const orders = await desk.listDeskOrders({ order_id: disputes.map((d) => d.order_id) }, { take: 200 })
  res.json({
    disputes: disputes.map((d) => {
      const o = orders.find((x) => x.order_id === d.order_id)
      return { ...d, display_no: o?.display_no ?? null, buyer_name: o?.buyer_name ?? null, buyer_phone: o?.buyer_phone ?? null }
    }),
  })
}
