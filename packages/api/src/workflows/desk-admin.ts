import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"
import { invalid, notAllowed, notFound } from "../lib/errors"
import { MetalEvents } from "../lib/events"
import { services } from "../lib/services"

export type ZoneInput = {
  id?: string
  name: string
  areas: string | null
  kind: "delivery" | "courier"
  rate_s: number | null
  rate_m: number | null
  rate_l: number | null
  rate_xl: number | null
  is_active: boolean
}

const saveZoneStep = createStep(
  "save-delivery-zone",
  async ({ id, ...data }: ZoneInput, { container }) => {
    const { desk } = services(container)
    const [previous] = id ? await desk.listDeliveryZones({ id }) : []
    if (id && !previous) throw notFound("Delivery area not found")
    const zone = previous ? await desk.updateDeliveryZones({ id: previous.id, ...data }) : await desk.createDeliveryZones(data)
    return new StepResponse(zone, { id: zone.id, previous })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { desk } = services(container)
    if (!undo.previous) return void (await desk.deleteDeliveryZones([undo.id]))
    const { created_at: _c, updated_at: _u, deleted_at: _d, ...previous } = undo.previous
    await desk.updateDeliveryZones(previous)
  }
)

export const saveZoneWorkflow = createWorkflow("save-delivery-zone", function (input: ZoneInput) {
  return new WorkflowResponse(saveZoneStep(input))
})

export type OpenDisputeInput = { order_id: string; customer_id: string; reason: string; photos: string[] }

const REPORTABLE = ["ready_for_pickup", "out_for_delivery", "delivery_failed", "completed"]

const openDisputeStep = createStep(
  "open-dispute",
  async (input: OpenDisputeInput, { container }) => {
    const { desk } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id, customer_id: input.customer_id })
    if (!order) throw notFound("Order not found")
    // The refund page tells buyers to report a wrong item before they give their code, so waiting orders count too.
    if (!REPORTABLE.includes(order.status)) throw notAllowed("You can report a problem once the item is ready or on its way")
    if (order.warranty_until && new Date(order.warranty_until) < new Date()) throw notAllowed("The warranty on this order has ended")
    const [open] = await desk.listDisputes({ order_id: input.order_id, status: "open" })
    if (open) throw invalid("You already reported a problem with this order")
    const dispute = await desk.createDisputes({ ...input, photos: input.photos as never, seller_id: order.seller_id })
    return new StepResponse(dispute, dispute.id)
  },
  async (id, { container }) => {
    if (id) await services(container).desk.deleteDisputes([id])
  }
)

export const openDisputeWorkflow = createWorkflow("open-dispute", function (input: OpenDisputeInput) {
  const dispute = openDisputeStep(input)
  emitEventStep({
    eventName: MetalEvents.DISPUTE_OPENED,
    data: transform({ dispute }, ({ dispute }) => ({ dispute_id: dispute.id, order_id: dispute.order_id })),
  })
  return new WorkflowResponse(dispute)
})

export type UpdateDisputeInput = { dispute_id: string; seller_id?: string; workshop_reply?: string; resolution?: string }

const updateDisputeStep = createStep(
  "update-dispute",
  async (input: UpdateDisputeInput, { container }) => {
    const { desk } = services(container)
    const [d] = await desk.listDisputes({ id: input.dispute_id, ...(input.seller_id ? { seller_id: input.seller_id } : {}) })
    if (!d) throw notFound("Dispute not found")
    if (d.status === "resolved") throw notAllowed("This dispute is already closed")
    const now = new Date()
    const updated = await desk.updateDisputes({
      id: d.id,
      ...(input.workshop_reply ? { workshop_reply: input.workshop_reply, workshop_replied_at: now } : {}),
      ...(input.resolution ? { resolution: input.resolution, resolved_at: now, status: "resolved" as const } : {}),
    })
    return new StepResponse(updated, {
      id: d.id, workshop_reply: d.workshop_reply, workshop_replied_at: d.workshop_replied_at,
      resolution: d.resolution, resolved_at: d.resolved_at, status: d.status,
    })
  },
  async (previous, { container }) => {
    if (previous) await services(container).desk.updateDisputes(previous)
  }
)

export const updateDisputeWorkflow = createWorkflow("update-dispute", function (input: UpdateDisputeInput) {
  return new WorkflowResponse(updateDisputeStep(input))
})

const setCommissionStatusStep = createStep(
  "set-commission-status",
  async (
    { seller_id, month, status }: { seller_id: string; month: string; status: "invoiced" | "paid" },
    { container }
  ) => {
    const { payments } = services(container)
    const from = status === "invoiced" ? "due" : "invoiced"
    const entries = await payments.listCommissionEntries({ seller_id, invoice_month: month, status: from }, { take: 10_000 })
    if (!entries.length) throw invalid(`No commission is ${from} for that workshop and month`)
    await payments.updateCommissionEntries(entries.map((e) => ({ id: e.id, status })))
    return new StepResponse({ count: entries.length }, { ids: entries.map((e) => e.id), from })
  },
  async (undo, { container }) => {
    if (undo) await services(container).payments.updateCommissionEntries(undo.ids.map((id) => ({ id, status: undo.from as "due" | "invoiced" })))
  }
)

export const setCommissionStatusWorkflow = createWorkflow(
  "set-commission-status",
  function (input: { seller_id: string; month: string; status: "invoiced" | "paid" }) {
    return new WorkflowResponse(setCommissionStatusStep(input))
  }
)

const setBuyerBlockedStep = createStep(
  "set-buyer-blocked",
  async ({ buyer_id, is_blocked }: { buyer_id: string; is_blocked: boolean }, { container }) => {
    const { phones } = services(container)
    const [b] = await phones.listBuyers({ id: buyer_id })
    if (!b) throw notFound("Buyer not found")
    return new StepResponse(await phones.updateBuyers({ id: buyer_id, is_blocked }), { id: buyer_id, is_blocked: b.is_blocked })
  },
  async (previous, { container }) => {
    if (previous) await services(container).phones.updateBuyers(previous)
  }
)

export const setBuyerBlockedWorkflow = createWorkflow(
  "set-buyer-blocked",
  function (input: { buyer_id: string; is_blocked: boolean }) {
    return new WorkflowResponse(setBuyerBlockedStep(input))
  }
)
