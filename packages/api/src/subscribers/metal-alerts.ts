import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { alerts, sendAlert, type Alert } from "../lib/alerts"
import { MetalEvents } from "../lib/events"
import { orderRows } from "../lib/order-view"
import { hideContacts } from "../lib/phone"
import { services } from "../lib/services"
import { SITE_NAMES } from "../lib/site-work"

type Payload = {
  order_id: string; to?: string; payment_id?: string; quote_id?: string; request_id?: string
  seller_ids?: string[]; milestone_id?: string; dispute_id?: string
  job_id?: string; by?: "buyer" | "workshop" | "admin"
  sender?: "buyer" | "workshop" | "admin"; alert?: boolean; answer?: "agreed" | "changes"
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
    to_agree: row.agreement !== "none", confirmed: !!order.confirmed_at,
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
  const bench = `${workshopUrl()}/metal-orders/${data.order_id}`
  if (event === MetalEvents.SHEET_SENT) return toBuyer(alerts.job_sheet_sent(o))
  if (event === MetalEvents.SHEET_ANSWERED) {
    const alert = data.answer === "agreed" ? alerts.workshop_sheet_agreed : alerts.workshop_sheet_changes
    return sendAlert(container, o.workshop_phone, alert(o.display_no, bench), data.order_id)
  }
  if (event === MetalEvents.MESSAGE_POSTED) {
    if (!data.alert) return
    const from = data.sender === "buyer" ? "the buyer" : data.sender === "workshop" ? o.workshop : "our office"
    if (data.sender !== "buyer") await toBuyer(alerts.new_message(o.display_no, from, o.link))
    // The workshop doesn't know about an order that isn't confirmed. Staff see the message in their panel.
    if (data.sender !== "workshop" && o.confirmed) {
      await sendAlert(container, o.workshop_phone, alerts.new_message(o.display_no, from, bench), data.order_id)
    }
    return
  }
  if (data.job_id) {
    const [job] = await s.site.listSiteJobs({ id: data.job_id })
    if (!job) return
    const info = {
      display_no: o.display_no, workshop: o.workshop, what: SITE_NAMES[job.kind].toLowerCase(), price: job.price ?? 0, reason: job.cancel_reason,
      day: job.visit_on && new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(job.visit_on)),
      link: `${o.link}#site-work`,
    }
    const toWorkshop = (alert: (i: typeof info) => Alert) => sendAlert(container, o.workshop_phone, alert({ ...info, link: bench }), data.order_id)
    if (event === MetalEvents.SITE_ASKED) return toWorkshop(alerts.workshop_site_asked)
    if (event === MetalEvents.SITE_OFFERED) return toBuyer(job.status === "offered" ? alerts.site_offer(info) : alerts.site_booked(info))
    if (event === MetalEvents.SITE_ANSWERED) return toWorkshop(alerts.workshop_site_agreed)
    if (event === MetalEvents.SITE_DONE) return toBuyer(alerts.site_done(info))
    // Whoever calls it off knows already, so the others are told.
    if (data.by !== "buyer") await toBuyer(alerts.site_cancelled(info))
    if (data.by !== "workshop" && o.confirmed) await toWorkshop(alerts.site_cancelled)
    return
  }
  if (event === MetalEvents.DISPUTE_OPENED) {
    return sendAlert(container, o.workshop_phone, alerts.workshop_dispute(o.display_no, `${workshopUrl()}/metal-orders`), data.order_id)
  }
  if (event === MetalEvents.ORDER_MOVED) {
    const template = data.to as "confirmed" | "ready_for_pickup" | "out_for_delivery" | "completed" | "cancelled" | "delivery_failed" | "preparing"
    // Buyers don't need a message for every bench step.
    if (template !== "preparing") await toBuyer(alerts[template](o))
    if (template === "confirmed") {
      const alert = o.to_agree ? alerts.workshop_order_to_agree : alerts.workshop_order_confirmed
      await sendAlert(container, o.workshop_phone, alert(o.display_no, bench), data.order_id)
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
