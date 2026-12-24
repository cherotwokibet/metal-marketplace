import { randomUUID } from "crypto"
import type { CreateOrderDTO, LinkDefinition } from "@medusajs/framework/types"
import { generateEntityId, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createOrdersStep, emitEventStep } from "@medusajs/medusa/core-flows"
import { createLinksStep, createOrderGroupStep } from "@mercurjs/core/workflows"
import { MercurModules } from "@mercurjs/types"
import { needsAgreement, type OrderDraft } from "../lib/basket"
import { sixDigitCode } from "../lib/codes"
import { MetalEvents } from "../lib/events"
import type { DeliveryMethod } from "../lib/order-status"
import { services } from "../lib/services"

export type Fulfilment = {
  method: DeliveryMethod
  zone_id?: string | null
  site_address?: string | null
  lat?: number | null
  lng?: number | null
  note?: string | null
}

export type CreateDeskOrdersInput = {
  /** One group per key, so a double tap on "Place order" can't create two. */
  key: string
  customer_id: string
  buyer_name: string
  buyer_phone: string
  fulfilment: Fulfilment
  drafts: OrderDraft[]
}

const METHOD_NAMES: Record<DeliveryMethod, string> = {
  pickup: "Pickup at the workshop",
  delivery: "Local delivery",
  courier: "Courier to another town",
}

const prepareOrdersStep = createStep("prepare-desk-orders", async (input: CreateDeskOrdersInput, { container }) => {
  const [region] = await container.resolve(Modules.REGION).listRegions({ currency_code: "kes" })
  const [store] = await container.resolve(Modules.STORE).listStores()
  const offerByLine: { line_id: string; offer_id: string }[] = []

  const orders = input.drafts.map((draft): CreateOrderDTO & { id: string } => ({
    id: generateEntityId(undefined, "order"),
    region_id: region?.id,
    sales_channel_id: store?.default_sales_channel_id ?? undefined,
    customer_id: input.customer_id,
    currency_code: "kes",
    status: "pending",
    shipping_address: {
      first_name: input.buyer_name,
      phone: input.buyer_phone,
      address_1: input.fulfilment.site_address ?? METHOD_NAMES[input.fulfilment.method],
      country_code: "ke",
    },
    items: draft.items.map(({ offer_id, offered: _offered, ...item }) => {
      const id = generateEntityId(undefined, "ordli")
      if (offer_id) offerByLine.push({ line_id: id, offer_id })
      return { ...item, id, subtitle: item.subtitle ?? undefined, thumbnail: item.thumbnail ?? undefined, requires_shipping: true }
    }),
    shipping_methods: [{ name: METHOD_NAMES[input.fulfilment.method], amount: draft.delivery_fee }],
    metadata: { source: "metal-pilot", kind: draft.kind },
  }))

  return new StepResponse({ orders, offerByLine, cart_id: `direct_${randomUUID()}` })
})

const createDeskRecordsStep = createStep(
  "create-desk-records",
  async (
    { input, orders }: { input: CreateDeskOrdersInput; orders: { id: string; display_id?: number }[] },
    { container }
  ) => {
    const { desk, site } = services(container)
    const f = input.fulfilment
    const records = await desk.createDeskOrders(
      orders.map((order, i) => {
        const d = input.drafts[i]
        return {
          order_id: order.id, placement_key: input.key, display_no: Number(order.display_id), seller_id: d.seller_id, customer_id: input.customer_id,
          buyer_name: input.buyer_name, buyer_phone: input.buyer_phone, kind: d.kind, quote_id: d.quote_id,
          items_total: d.items_total, delivery_fee: d.delivery_fee, delivery_fee_pending: d.delivery_fee_pending,
          total: d.items_total + d.delivery_fee, deposit_required: d.deposit_required, warranty_days: d.warranty_days, agreement_required: needsAgreement(d),
          method: f.method, size_class: d.size_class, zone_id: f.zone_id ?? null, site_address: f.site_address ?? null,
          lat: f.lat ?? null, lng: f.lng ?? null, buyer_note: f.note ?? null, code: sixDigitCode(),
        }
      })
    )
    const events = await desk.createDeskEvents(
      orders.map((o) => ({ order_id: o.id, to_status: "placed", actor: "buyer" as const, actor_id: input.customer_id }))
    )
    const jobs = orders.flatMap((order, i) => (input.drafts[i].jobs ?? []).map((job) => ({
      ...job, order_id: order.id, seller_id: input.drafts[i].seller_id, customer_id: input.customer_id, with_order: true,
      // A listed price is agreed by ordering. Anything else waits for the workshop.
      status: job.price === null ? ("asked" as const) : ("agreed" as const), agreed_at: job.price === null ? null : new Date(),
      site_address: f.site_address ?? null, lat: f.lat ?? null, lng: f.lng ?? null,
    })))
    const made = jobs.length ? await site.createSiteJobs(jobs) : []
    return new StepResponse(records, { records: records.map((r) => r.id), events: events.map((e) => e.id), jobs: made.map((j) => j.id) })
  },
  async (ids, { container }) => {
    if (!ids) return
    const { desk, site } = services(container)
    if (ids.jobs.length) await site.deleteSiteJobs(ids.jobs)
    await desk.deleteDeskOrders(ids.records)
    await desk.deleteDeskEvents(ids.events)
  }
)

/** Creates one Medusa order per workshop draft, grouped, linked to its seller, with its desk record. */
export const createDeskOrdersWorkflow = createWorkflow(
  "create-desk-orders",
  function (input: CreateDeskOrdersInput) {
    const prepared = prepareOrdersStep(input)
    const group = createOrderGroupStep(
      transform({ input, prepared }, ({ input, prepared }) => ({
        cart_id: prepared.cart_id, customer_id: input.customer_id, idempotency_key: input.key,
      }))
    )
    const created = createOrdersStep(prepared.orders)
    // createOrders doesn't promise an order, so match rows back to their drafts by id.
    const inDraftOrder = transform({ prepared, created }, ({ prepared, created }) =>
      prepared.orders.map((o) => ({ id: o.id, display_id: created.find((c) => c.id === o.id)?.display_id }))
    )

    createLinksStep(
      transform({ input, prepared, group }, ({ input, prepared, group }): LinkDefinition[] => [
        ...prepared.orders.map((o, i) => ({
          [Modules.ORDER]: { order_id: o.id },
          [MercurModules.SELLER]: { seller_id: input.drafts[i].seller_id },
        })),
        ...prepared.orders.map((o) => ({
          [MercurModules.SELLER]: { order_group_id: group.id },
          [Modules.ORDER]: { order_id: o.id },
        })),
        ...prepared.offerByLine.map((l) => ({
          [Modules.ORDER]: { order_line_item_id: l.line_id },
          [MercurModules.OFFER]: { offer_id: l.offer_id },
        })),
      ])
    )

    const records = createDeskRecordsStep({ input, orders: inDraftOrder })
    emitEventStep({
      eventName: MetalEvents.ORDER_PLACED,
      data: transform({ prepared }, ({ prepared }) => prepared.orders.map((o) => ({ order_id: o.id }))),
    })
    return new WorkflowResponse(records)
  }
)
