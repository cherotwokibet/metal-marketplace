import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { alerts, sendAlert, type Alert } from "../lib/alerts"
import { MetalEvents } from "../lib/events"
import { orderRows } from "../lib/order-view"
import { hideContacts } from "../lib/phone"
import { services } from "../lib/services"

type Payload = {
  order_id: string; to?: string; payment_id?: string; quote_id?: string; request_id?: string
  seller_ids?: string[]; milestone_id?: string; dispute_id?: string
}

const shopUrl = () => process.env.STOREFRONT_URL || "http://localhost:8000"
const workshopUrl = () => process.env.VENDOR_PANEL_URL || "http://localhost:9000/seller"

async function orderInfo(container: MedusaContainer, order_id: string) {
  const { desk, workshops } = services(container)
  const [order] = await desk.listDeskOrders({ order_id })
  if (!order) return null
  const [[row], [profile]] = await Promise.all([
    orderRows(container, [order]), workshops.listWorkshopProfiles({ seller_id: order.seller_id }),
  ])
  return {
    buyer_phone: order.buyer_phone, workshop_phone: profile?.phone ?? null,
    display_no: order.display_no, total: order.total, due: row.due, code: order.code,
    workshop: row.workshop?.name ?? "the workshop", address: profile?.address ?? null,
    rider_name: order.rider_name, rider_phone: order.rider_phone, cancel_reason: order.cancel_reason,
    link: `${shopUrl()}/orders/${order_id}`,
  }
}

async function handle(container: MedusaContainer, event: string, data: Payload) {
  const s = services(container)
  if (event === MetalEvents.REQUEST_CREATED) {
    const [request] = await s.quotes.listQuoteRequests({ id: data.request_id })
    const profiles = await s.workshops.listWorkshopProfiles({ seller_id: data.seller_ids })
    for (const p of profiles) {
      await sendAlert(container, p.phone, alerts.workshop_new_request(hideContacts(request.item_type, "[hidden]"), `${workshopUrl()}/quote-requests`), request.id)
    }
    return
  }
  if (event === MetalEvents.QUOTE_SENT) {
    const [quote] = await s.quotes.listQuotes({ id: data.quote_id })
    const [request] = await s.quotes.listQuoteRequests({ id: quote.request_id })
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: sellers } = await query.graph({ entity: "seller", fields: ["name"], filters: { id: quote.seller_id } })
    await sendAlert(
      container, request.buyer_phone,
      alerts.quote_received(sellers[0]?.name ?? "A workshop", quote.total, `${shopUrl()}/quotes/${request.id}`), request.id
    )
    return
  }

  const o = await orderInfo(container, data.order_id)
  if (!o) return
  const toBuyer = (alert: Alert) => sendAlert(container, o.buyer_phone, alert, data.order_id)

  if (event === MetalEvents.ORDER_PLACED) return toBuyer(alerts.order_placed(o))
  if (event === MetalEvents.PAYMENT_RECORDED) {
    const [payment] = await s.payments.listPaymentRecords({ id: data.payment_id })
    return toBuyer(alerts.payment_recorded(payment.amount, o))
  }
  if (event === MetalEvents.MILESTONE_DONE) {
    const [milestone] = await s.quotes.listMilestones({ id: data.milestone_id })
    return toBuyer(alerts.progress_posted(milestone.name, o))
  }
  if (event === MetalEvents.DISPUTE_OPENED) {
    return sendAlert(container, o.workshop_phone, alerts.workshop_dispute(o.display_no, `${workshopUrl()}/metal-orders`), data.order_id)
  }
  if (event === MetalEvents.ORDER_MOVED) {
    const template = data.to as "confirmed" | "ready_for_pickup" | "out_for_delivery" | "completed" | "cancelled" | "delivery_failed" | "preparing"
    // Buyers don't need a message for every bench step.
    if (template !== "preparing") await toBuyer(alerts[template](o))
    if (template === "confirmed") {
      await sendAlert(container, o.workshop_phone, alerts.workshop_order_confirmed(o.display_no, `${workshopUrl()}/metal-orders`), data.order_id)
    }
  }
}

export default async function metalAlerts({ event, container }: SubscriberArgs<Payload | Payload[]>) {
  for (const data of Array.isArray(event.data) ? event.data : [event.data]) {
    await handle(container, event.name, data)
  }
}

export const config: SubscriberConfig = {
  event: Object.values(MetalEvents).filter((e) => e !== MetalEvents.QUOTE_ACCEPTED),
  context: { subscriberId: "metal-alerts" },
}
