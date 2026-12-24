import { randomUUID } from "crypto"
import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createReviewWorkflow } from "@mercurjs/core/workflows"
import { MercurModules } from "@mercurjs/types"
import { findCommonsPhotos } from "../lib/commons"
import { DEMO_PUBLISHABLE_KEY, demoMode } from "../lib/demo"
import { services } from "../lib/services"
import { openDisputeWorkflow } from "../workflows/desk-admin"
import { answerJobSheetWorkflow, postOrderMessageWorkflow, sendJobSheetWorkflow } from "../workflows/job-sheets"
import { moveOrderWorkflow } from "../workflows/move-order"
import { placeOrdersWorkflow } from "../workflows/place-orders"
import { acceptQuoteWorkflow, createQuoteRequestWorkflow, postMessageWorkflow, sendQuoteWorkflow } from "../workflows/quotes"
import { recordPaymentWorkflow } from "../workflows/record-payment"
import { answerSiteJobWorkflow, askSiteJobWorkflow, offerSiteJobWorkflow } from "../workflows/site-jobs"
import { saveWorkshopProfileWorkflow } from "../workflows/workshops"
import { BUYERS, ORDERS, QUOTE_REQUESTS, SAMPLE_DESIGN, SAMPLE_SITE_JOBS, WORK_PHOTOS } from "./demo-data"
import { addSamplePictures } from "./sample-pictures"
import { addSampleSiteServices } from "./sample-site-services"
import { CATEGORIES, WORKSHOPS } from "./seed-data"

/** Days from now, as the date a job sheet uses. */
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

/** Gives one confirmed order a design, a conversation and a job sheet that waits for the buyer. */
async function addSampleDesign(container: MedusaContainer) {
  const { desk } = services(container)
  const [order] = await desk.listDeskOrders({ placement_key: SAMPLE_DESIGN.order, status: "confirmed" })
  if (!order) return
  const { order_id } = order
  if ((await desk.listOrderMessages({ order_id }, { take: 1 })).length || (await desk.listJobSheets({ order_id }, { take: 1 })).length) return

  const shop = (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")
  const files = [`${shop}/samples/${SAMPLE_DESIGN.picture}.jpg`]
  const orders = container.resolve(Modules.ORDER)
  const { items: [line] } = await orders.retrieveOrder(order_id, { relations: ["items"] }) as { items: { id: string; metadata: object | null }[] }
  await orders.updateOrderLineItems(line.id, { metadata: { ...line.metadata, design_note: SAMPLE_DESIGN.note, design_files: files } })
  await desk.updateDeskOrders({ id: order.id, agreement_required: true })
  const sender_id = { buyer: order.customer_id, workshop: order.seller_id, admin: "demo" }
  for (const m of SAMPLE_DESIGN.messages) {
    await postOrderMessageWorkflow(container).run({ input: { order_id, sender: m.from, sender_id: sender_id[m.from], body: m.body, files: [] } })
  }
  const { days, ...sheet } = SAMPLE_DESIGN.sheet
  await sendJobSheetWorkflow(container).run({ input: { ...sheet, order_id, sent_by: order.seller_id, ready_by: inDays(days), files } })
}

/** Installation, repainting and a repair on three sample orders, each at a different step. */
async function addSampleSiteJobs(container: MedusaContainer) {
  const { desk, site } = services(container)
  const [, have] = await site.listAndCountSiteJobs({}, { take: 1 })
  if (have) return
  for (const { order, price, in_days, note, agreed, ...ask } of SAMPLE_SITE_JOBS) {
    const [o] = await desk.listDeskOrders({ placement_key: order })
    // Someone may have moved the order on by hand in a demo that is already running.
    if (!o || !["confirmed", "completed"].includes(o.status)) continue
    const { result: { job_id, order_id } } = await askSiteJobWorkflow(container).run({ input: { ...ask, order_id: o.order_id, customer_id: o.customer_id, files: [] } })
    if (price === undefined) continue
    await offerSiteJobWorkflow(container).run({ input: { job_id, order_id, price, visit_on: inDays(in_days!), note } })
    if (agreed) await answerSiteJobWorkflow(container).run({ input: { job_id, order_id, actor: "buyer", answer: "agreed", price } })
  }
}

/** Fills the online demo with photos, buyers, orders at every stage, quotes and reviews. Run after `seed`. */
export default async function seedDemoOrders({ container }: ExecArgs) {
  if (!demoMode()) throw new Error("Set DEMO_MODE=true. This script is only for the demo.")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { desk, payments, phones, quotes, workshops } = services(container)
  await container.resolve(ContainerRegistrationKeys.PG_CONNECTION)("api_key")
    .where({ type: "publishable", title: "Storefront" }).update({ token: DEMO_PUBLISHABLE_KEY })
  // Before the check below, so a demo that is already running gets the new pictures too.
  await addSamplePictures(container)
  await addSampleSiteServices(container)
  // The first sample workshop does every kind of work, also kinds that were added later.
  const [anchor] = await workshops.listWorkshopProfiles({ is_anchor: true }, { take: 1 })
  if (anchor) await workshops.updateWorkshopProfiles({ id: anchor.id, categories: CATEGORIES.map((c) => c.handle) as never })

  if ((await phones.listBuyers({ phone: BUYERS[0].phone })).length) {
    await addSampleDesign(container)
    return addSampleSiteJobs(container)
  }

  const { data: found } = await query.graph({ entity: "seller", fields: ["id", "email"], filters: { email: WORKSHOPS.map((w) => w.email) } })
  const sellers = WORKSHOPS.map((w) => (found as unknown as { id: string; email: string }[]).find((s) => s.email === w.email)!.id)

  const photos = await findCommonsPhotos(WORK_PHOTOS.flat())
  for (const [i, names] of WORK_PHOTOS.entries()) {
    const work = names.flatMap((n) => photos.get(n) ?? [])
    if (work.length) {
      await saveWorkshopProfileWorkflow(container).run({ input: { seller_id: sellers[i], work_photos: work.map((p) => p.url) } })
      await container.resolve<{ updateSellers(d: object): Promise<unknown> }>(MercurModules.SELLER).updateSellers({
        id: sellers[i], description: `${WORKSHOPS[i].description} Sample photos: ${work.map((p) => p.credit).join("; ")}.`,
      })
    }
  }

  const customers = container.resolve(Modules.CUSTOMER)
  const buyers: { customer_id: string; name: string }[] = []
  for (const b of BUYERS) {
    const customer = await customers.createCustomers({ email: `${randomUUID()}@phone.invalid`, phone: b.phone, first_name: b.name, has_account: true })
    await phones.createBuyers({ ...b, customer_id: customer.id })
    buyers.push({ customer_id: customer.id, name: b.name })
  }

  const { data: offers } = await query.graph({ entity: "offer", fields: ["id", "sku"] })
  const [town] = await desk.listDeliveryZones({ name: "Eldoret town" })
  const staff = { actor: "admin" as const, actor_id: "demo" }

  for (const [i, o] of ORDERS.entries()) {
    const buyer = buyers[o.buyer]
    const offer = (offers as unknown as { id: string; sku: string }[]).find((x) => x.sku === o.handle.toUpperCase())!
    const { result: [order] } = await placeOrdersWorkflow(container).run({
      input: {
        key: `demo-${i}`, customer_id: buyer.customer_id, buyer_name: buyer.name,
        lines: [{ offer_id: offer.id, quantity: o.quantity, width_mm: o.width ?? null, height_mm: o.height ?? null }],
        fulfilment: o.deliver ? { method: "delivery", zone_id: town.id, site_address: o.deliver } : { method: "pickup" },
      },
    })
    for (const to of o.steps) {
      const [now] = await desk.listDeskOrders({ order_id: order.order_id })
      await moveOrderWorkflow(container).run({
        input: {
          order_id: order.order_id, to, ...staff, code: now.code,
          ...(to === "cancelled" ? { note: "The buyer chose a different size" } : {}),
          ...(to === "out_for_delivery" ? { rider_name: "Demo Rider", rider_phone: "0700000009" } : {}),
        },
      })
      if (to === "confirmed" && o.paid) {
        const [{ total, seller_id }] = await desk.listDeskOrders({ order_id: order.order_id })
        await recordPaymentWorkflow(container).run({
          input: {
            order_id: order.order_id, amount: o.paid === "full" ? total : Math.round(total / 2),
            method: i % 2 ? "cash" : "mpesa_till", mpesa_code: i % 2 ? null : `DEMO${String(100_000 + i)}`,
            received_by: "Demo counter", recorded_by: seller_id,
          },
        })
      }
    }
    if (o.review) {
      const { result: review } = await createReviewWorkflow(container).run({
        input: { customer_id: buyer.customer_id, order_id: order.order_id, reference: "seller", reference_id: order.seller_id, rating: o.review.rating, customer_note: o.review.note },
      })
      await container.resolve<{ updateReviews(d: object): Promise<unknown> }>(MercurModules.REVIEW)
        .updateReviews({ id: (review as { id: string }).id, status: "published" })
    }
    if (o.problem) {
      await openDisputeWorkflow(container).run({ input: { order_id: order.order_id, customer_id: buyer.customer_id, reason: o.problem, photos: [] } })
    }
  }

  for (const { buyer: b, quotes: replies, accept, ...input } of QUOTE_REQUESTS) {
    const buyer = buyers[b]
    const { result: { request } } = await createQuoteRequestWorkflow(container).run({
      input: { ...input, customer_id: buyer.customer_id, buyer_name: buyer.name, material: "Mild steel" },
    })
    for (const r of replies) {
      const seller_id = sellers[r.workshop]
      await sendQuoteWorkflow(container).run({
        input: { request_id: request.id, seller_id, lines: r.lines, deposit_percent: 50, lead_time_days: r.days, warranty_days: 90, size_class: "L", includes_delivery: true, valid_days: 30 },
      })
      if (r.message) await postMessageWorkflow(container).run({ input: { request_id: request.id, seller_id, sender: "workshop", body: r.message } })
    }
    if (accept !== undefined) {
      const [quote] = await quotes.listQuotes({ request_id: request.id, seller_id: sellers[replies[accept].workshop] })
      const { result: order } = await acceptQuoteWorkflow(container).run({
        input: { quote_id: quote.id, customer_id: buyer.customer_id, fulfilment: { method: "delivery", zone_id: town.id, site_address: input.site_address } },
      })
      await moveOrderWorkflow(container).run({ input: { order_id: order.order_id, to: "confirmed", ...staff } })
      const { result: sheet } = await sendJobSheetWorkflow(container).run({
        input: {
          order_id: order.order_id, sent_by: quote.seller_id, work: input.description, materials: "Mild steel, 12 mm square bar",
          finish: "Red oxide primer and black gloss", ready_by: inDays(replies[accept].days), files: [], price_change: 0, deposit_required: order.deposit_required,
        },
      })
      await answerJobSheetWorkflow(container).run({
        input: { order_id: order.order_id, sheet_id: sheet.id, answer: "agreed", actor: "buyer", actor_id: buyer.customer_id },
      })
      await recordPaymentWorkflow(container).run({
        input: { order_id: order.order_id, amount: order.deposit_required, method: "counter", received_by: "Demo counter", recorded_by: quote.seller_id },
      })
      await moveOrderWorkflow(container).run({ input: { order_id: order.order_id, to: "preparing", ...staff } })
    }
  }
  await addSampleDesign(container)
  await addSampleSiteJobs(container)
  const [, paid] = await payments.listAndCountPaymentRecords({}, { take: 1 })
  container.resolve(ContainerRegistrationKeys.LOGGER).info(`Demo ready: ${photos.size} photos, ${ORDERS.length + 1} orders, ${paid} payments`)
}
