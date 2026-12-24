import type { MedusaContainer } from "@medusajs/framework/types"
import { sendSms, type SendResult } from "../adapters/sms"
import { sendWhatsApp } from "../adapters/whatsapp"
import { services } from "./services"

const kes = (n: number) => `KES ${n.toLocaleString("en-KE")}`

/** `name` is the WhatsApp template to register with Meta; `params` fill its {{1}}, {{2}}… in order. */
export type Alert = { name: string; params: string[]; text: string }

type OrderInfo = {
  display_no: number; total: number; due: number; code: string; workshop: string
  address: string | null; rider_name: string | null; rider_phone: string | null; cancel_reason: string | null; to_agree: boolean; link: string
}

/** Work at the buyer's place. `day` is ready to read, such as "Tue 6 Jan". */
type SiteInfo = { display_no: number; workshop: string; what: string; price: number; day: string | null; reason: string | null; link: string }

export const alerts = {
  order_placed: (o: OrderInfo): Alert => ({
    name: "order_placed", params: [String(o.display_no), kes(o.total)],
    text: `We have your order #${o.display_no} for ${kes(o.total)}. We'll call you shortly to confirm it. ${o.link}`,
  }),
  confirmed: (o: OrderInfo): Alert => (o.to_agree ? {
    name: "order_confirmed_to_agree", params: [String(o.display_no), o.workshop],
    text: `Order #${o.display_no} is confirmed. ${o.workshop} will send you a job sheet to check. Work starts once you agree to it. ${o.link}`,
  } : {
    name: "order_confirmed", params: [String(o.display_no), o.workshop],
    text: `Order #${o.display_no} is confirmed. ${o.workshop} will start on it. ${o.link}`,
  }),
  ready_for_pickup: (o: OrderInfo): Alert => ({
    name: "order_ready", params: [String(o.display_no), o.workshop, o.address ?? "", o.code, kes(o.due)],
    text: `Order #${o.display_no} is ready at ${o.workshop}${o.address ? `, ${o.address}` : ""}. Pickup code: ${o.code}. To pay: ${kes(o.due)}.`,
  }),
  out_for_delivery: (o: OrderInfo): Alert => ({
    name: "order_out_for_delivery", params: [String(o.display_no), o.rider_name ?? "", o.rider_phone ?? "", o.code, kes(o.due)],
    text: `Order #${o.display_no} is on the way with ${o.rider_name} (${o.rider_phone}). Give the code ${o.code} only when you have the item. To pay: ${kes(o.due)}.`,
  }),
  completed: (o: OrderInfo): Alert => ({
    name: "order_completed", params: [String(o.display_no), o.workshop],
    text: `Order #${o.display_no} is complete. Thank you! Tell others how ${o.workshop} did: ${o.link}`,
  }),
  cancelled: (o: OrderInfo): Alert => ({
    name: "order_cancelled", params: [String(o.display_no), o.cancel_reason ?? ""],
    text: `Order #${o.display_no} was cancelled: ${o.cancel_reason ?? "call us for details"}.`,
  }),
  delivery_failed: (o: OrderInfo): Alert => ({
    name: "delivery_failed", params: [String(o.display_no)],
    text: `We couldn't deliver order #${o.display_no}. We'll call you to try again.`,
  }),
  payment_recorded: (amount: number, o: OrderInfo): Alert => ({
    name: "payment_recorded", params: [kes(amount), String(o.display_no), kes(o.due)],
    text: `Received ${kes(amount)} for order #${o.display_no}. Balance: ${kes(o.due)}.`,
  }),
  quote_received: (workshop: string, total: number, link: string): Alert => ({
    name: "quote_received", params: [workshop, kes(total)],
    text: `${workshop} sent you a quote of ${kes(total)}. Compare your quotes: ${link}`,
  }),
  progress_posted: (step: string, o: OrderInfo): Alert => ({
    name: "progress_posted", params: [String(o.display_no), step],
    text: `New photos for order #${o.display_no}: ${step}. ${o.link}`,
  }),
  site_offer: (j: SiteInfo): Alert => ({
    name: "site_offer", params: [j.workshop, j.what, kes(j.price), String(j.display_no)],
    text: `${j.workshop} can do this for order #${j.display_no}: ${j.what}, ${kes(j.price)}${j.day ? `, on ${j.day}` : ""}. Say yes or no: ${j.link}`,
  }),
  site_booked: (j: SiteInfo): Alert => ({
    name: "site_booked", params: [j.workshop, j.what, j.day ?? "a day you agree", String(j.display_no)],
    text: `${j.workshop} is booked for order #${j.display_no}: ${j.what}, ${j.day ? `on ${j.day}` : "on a day you agree"}. ${j.price ? `You pay ${kes(j.price)} when it's done.` : "Nothing extra to pay."} ${j.link}`,
  }),
  site_done: (j: SiteInfo): Alert => ({
    name: "site_done", params: [j.workshop, j.what, String(j.display_no)],
    text: `${j.workshop} says this is done for order #${j.display_no}: ${j.what}${j.price ? `, ${kes(j.price)} paid` : ""}. Is something wrong? Tell us: ${j.link}`,
  }),
  site_cancelled: (j: SiteInfo): Alert => ({
    name: "site_cancelled", params: [j.what, String(j.display_no), j.reason ?? ""],
    text: `Cancelled for order #${j.display_no}: ${j.what}. ${j.reason ?? ""}`.trim(),
  }),
  workshop_site_asked: (j: SiteInfo): Alert => ({
    name: "workshop_site_asked", params: [j.what, String(j.display_no)],
    text: `The buyer of order #${j.display_no} asks for: ${j.what}. Send your price and a day: ${j.link}`,
  }),
  workshop_site_agreed: (j: SiteInfo): Alert => ({
    name: "workshop_site_agreed", params: [j.what, String(j.display_no)],
    text: `The buyer said yes for order #${j.display_no}: ${j.what}, ${kes(j.price)}${j.day ? `, on ${j.day}` : ". Set a day"}. ${j.link}`,
  }),
  workshop_new_request: (item: string, link: string): Alert => ({
    name: "workshop_new_request", params: [item],
    text: `New quote request: ${item}. Reply within 24 hours to win the job: ${link}`,
  }),
  workshop_order_confirmed: (displayNo: number, link: string): Alert => ({
    name: "workshop_order_confirmed", params: [String(displayNo)],
    text: `Order #${displayNo} is confirmed with the buyer. Start preparing it: ${link}`,
  }),
  workshop_order_to_agree: (displayNo: number, link: string): Alert => ({
    name: "workshop_order_to_agree", params: [String(displayNo)],
    text: `Order #${displayNo} is confirmed. Send the buyer a job sheet to agree before you start: ${link}`,
  }),
  job_sheet_sent: (o: OrderInfo): Alert => ({
    name: "job_sheet_sent", params: [String(o.display_no), o.workshop, o.link],
    text: `${o.workshop} sent the job sheet for order #${o.display_no}. Check it and agree, or ask for changes: ${o.link}`,
  }),
  workshop_sheet_agreed: (displayNo: number, link: string): Alert => ({
    name: "workshop_sheet_agreed", params: [String(displayNo)],
    text: `The buyer agreed to the job sheet for order #${displayNo}: ${link}`,
  }),
  workshop_sheet_changes: (displayNo: number, link: string): Alert => ({
    name: "workshop_sheet_changes", params: [String(displayNo)],
    text: `The buyer wants changes to the job sheet for order #${displayNo}: ${link}`,
  }),
  new_message: (displayNo: number, from: string, link: string): Alert => ({
    name: "order_message", params: [String(displayNo), from, link],
    text: `New message from ${from} about order #${displayNo}: ${link}`,
  }),
  workshop_dispute: (displayNo: number, link: string): Alert => ({
    name: "workshop_dispute", params: [String(displayNo)],
    text: `The buyer reported a problem with order #${displayNo}. Reply within 48 hours: ${link}`,
  }),
}

/** WhatsApp first because it is cheaper, SMS when it isn't set up or fails. Every try is logged. */
export async function sendAlert(container: MedusaContainer, to: string | null | undefined, alert: Alert, reference: string) {
  if (!to) return
  let channel: "whatsapp" | "sms" | "none" = "whatsapp"
  let result: SendResult = await sendWhatsApp(to, alert.name, alert.params)
  if (result.status !== "sent") {
    channel = "sms"
    result = await sendSms(to, alert.text)
  }
  if (result.status === "not_configured") channel = "none"
  // The log is open to staff, so handover codes are blanked.
  const body = alert.text.replace(/\b\d{6}\b/g, "••••••")
  await services(container).alerts.createAlertLogs({
    to, template: alert.name, channel, body, status: result.status, error: result.error ?? null, reference,
  })
}
