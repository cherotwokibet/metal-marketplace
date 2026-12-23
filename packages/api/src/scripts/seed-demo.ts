import { randomUUID } from "crypto"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { createReviewWorkflow } from "@mercurjs/core/workflows"
import { MercurModules } from "@mercurjs/types"
import { findCommonsPhotos } from "../lib/commons"
import { DEMO_PUBLISHABLE_KEY, demoMode } from "../lib/demo"
import { services } from "../lib/services"
import { openDisputeWorkflow } from "../workflows/desk-admin"
import { moveOrderWorkflow } from "../workflows/move-order"
import { placeOrdersWorkflow } from "../workflows/place-orders"
import { acceptQuoteWorkflow, createQuoteRequestWorkflow, postMessageWorkflow, sendQuoteWorkflow } from "../workflows/quotes"
import { recordPaymentWorkflow } from "../workflows/record-payment"
import { saveWorkshopProfileWorkflow } from "../workflows/workshops"
import { BUYERS, ITEM_PHOTOS, ORDERS, QUOTE_REQUESTS, WORK_PHOTOS } from "./demo-data"
import { WORKSHOPS } from "./seed-data"

/** Fills the online demo with photos, buyers, orders at every stage, quotes and reviews. Run after `seed`. */
export default async function seedDemoOrders({ container }: ExecArgs) {
  if (!demoMode()) throw new Error("Set DEMO_MODE=true. This script is only for the demo.")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { desk, payments, phones, quotes } = services(container)
  await container.resolve(ContainerRegistrationKeys.PG_CONNECTION)("api_key")
    .where({ type: "publishable", title: "Storefront" }).update({ token: DEMO_PUBLISHABLE_KEY })

  if ((await phones.listBuyers({ phone: BUYERS[0].phone })).length) return

  const { data: found } = await query.graph({ entity: "seller", fields: ["id", "email"], filters: { email: WORKSHOPS.map((w) => w.email) } })
  const sellers = WORKSHOPS.map((w) => (found as unknown as { id: string; email: string }[]).find((s) => s.email === w.email)!.id)

  const photos = await findCommonsPhotos([...Object.values(ITEM_PHOTOS), ...WORK_PHOTOS.flat()])
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "handle", "description"], filters: { handle: Object.keys(ITEM_PHOTOS) } })
  for (const p of products as { id: string; handle: string; description: string | null }[]) {
    const photo = photos.get(ITEM_PHOTOS[p.handle])
    if (!photo) continue
    await updateProductsWorkflow(container).run({
      input: { products: [{ id: p.id, thumbnail: photo.url, images: [{ url: photo.url }], description: `${p.description} Sample photo: ${photo.credit}.` }] },
    })
  }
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
      await recordPaymentWorkflow(container).run({
        input: { order_id: order.order_id, amount: order.deposit_required, method: "counter", received_by: "Demo counter", recorded_by: quote.seller_id },
      })
      await moveOrderWorkflow(container).run({ input: { order_id: order.order_id, to: "preparing", ...staff } })
    }
  }
  const [, paid] = await payments.listAndCountPaymentRecords({}, { take: 1 })
  container.resolve(ContainerRegistrationKeys.LOGGER).info(`Demo ready: ${photos.size} photos, ${ORDERS.length + 1} orders, ${paid} payments`)
}
