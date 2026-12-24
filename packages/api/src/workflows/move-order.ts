import { Modules, OrderStatus } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, emitEventStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { agreementState, SHEET_STAGES } from "../lib/agreement"
import { MAX_CODE_ATTEMPTS, sameCode, sixDigitCode } from "../lib/codes"
import { commissionAmount, invoiceMonth } from "../lib/commission"
import { invalid, notAllowed, notFound, ruled } from "../lib/errors"
import { MetalEvents } from "../lib/events"
import { assertMove, type Actor, type DeskStatus } from "../lib/order-status"
import { paidTotal } from "../lib/payments"
import { normalizeKenyanPhone } from "../lib/phone"
import { services } from "../lib/services"
import { OPEN_JOB } from "../lib/site-work"

export type MoveOrderInput = {
  order_id: string
  to: DeskStatus
  actor: Actor
  actor_id: string
  note?: string | null
  code?: string
  rider_name?: string
  rider_phone?: string
  proof_photo_url?: string | null
  /** Set by staff while confirming. */
  delivery_fee?: number
  deposit_required?: number
}

/** Cutting, welding and finishing. The steps around them are about money. */
const PHOTO_STEPS = [1, 2, 3]
const DAY = 24 * 60 * 60 * 1000

const moveDeskOrderStep = createStep(
  "move-desk-order",
  async (input: MoveOrderInput, { container }) => {
    const { desk, payments, quotes } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id })
    if (!order) throw notFound("Order not found")

    const delivery_fee = input.to === "confirmed" ? input.delivery_fee ?? order.delivery_fee : order.delivery_fee
    const total = order.items_total + delivery_fee
    const deposit_required = input.to === "confirmed" ? input.deposit_required ?? order.deposit_required : order.deposit_required
    if (deposit_required > total) throw invalid("The deposit can't be more than the order total")

    const paid = paidTotal(await payments.listPaymentRecords({ order_id: order.order_id }, { take: 1000 }))
    const sheets = await desk.listJobSheets({ order_id: order.order_id }, { take: 100 })
    ruled(() =>
      assertMove({
        agreement: agreementState(order.agreement_required, sheets),
        from: order.status, to: input.to, actor: input.actor, method: order.method, total, paid, deposit_required,
        delivery_fee_pending: order.delivery_fee_pending && input.delivery_fee === undefined,
      })
    )

    if (input.to === "out_for_delivery" && !(input.rider_name && input.rider_phone)) {
      throw invalid(order.method === "courier" ? "Enter the courier and tracking contact" : "Enter the rider's name and phone")
    }
    let rider_phone = input.rider_phone
    if (input.to === "out_for_delivery" && order.method === "delivery") {
      // The buyer is sent this number, so it has to work. Courier parcels have a tracking number instead.
      const normal = normalizeKenyanPhone(input.rider_phone ?? "")
      if (!normal) throw invalid("Enter the rider's mobile number, like 0712 345 678")
      rider_phone = normal
    }
    // The plan promises buyers progress photos on custom jobs. Staff can still move the order if a workshop is stuck.
    if (input.actor === "workshop" && order.kind === "custom" && order.status === "preparing") {
      const [open] = await quotes.listMilestones(
        { order_id: order.order_id, done_at: null, position: PHOTO_STEPS }, { order: { position: "ASC" }, take: 1 }
      )
      if (open) throw notAllowed(`Add the progress photos for "${open.name}" first`)
    }
    if ((input.to === "cancelled" || input.to === "delivery_failed") && !input.note) {
      throw invalid("Say what happened")
    }

    if (input.to === "completed") {
      if (order.code_attempts >= MAX_CODE_ATTEMPTS) {
        throw notAllowed("Too many wrong codes. Marketplace staff must send the buyer a new one.")
      }
      if (!input.code || !sameCode(input.code, order.code)) {
        // Kept even though the move fails: a failed step has nothing to roll back.
        await desk.updateDeskOrders({ id: order.id, code_attempts: order.code_attempts + 1 })
        throw invalid("That code doesn't match this order")
      }
    }

    const now = new Date()
    const updated = await desk.updateDeskOrders({
      id: order.id,
      status: input.to,
      delivery_fee, total, deposit_required,
      ...(input.to === "confirmed"
        ? { confirmed_by: input.actor_id, confirmed_at: now, confirmation_note: input.note ?? null, delivery_fee_pending: false }
        : {}),
      ...(input.to === "out_for_delivery" ? { rider_name: input.rider_name, rider_phone } : {}),
      ...(input.to === "completed"
        ? {
            completed_at: now,
            warranty_until: new Date(now.getTime() + order.warranty_days * DAY),
            proof_photo_url: input.proof_photo_url ?? order.proof_photo_url,
          }
        : {}),
      ...(input.to === "cancelled" ? { cancel_reason: input.note } : {}),
    })
    // A change nobody answered in time is off. What was agreed before it stands, and is what everyone sees.
    const unanswered = SHEET_STAGES.includes(input.to) ? [] : sheets.filter((s) => s.status === "sent" || s.status === "changes")
    if (unanswered.length) await desk.updateJobSheets(unanswered.map((s) => ({ id: s.id, status: "replaced" as const })))
    const event = await desk.createDeskEvents({
      order_id: order.order_id, from_status: order.status, to_status: input.to,
      actor: input.actor, actor_id: input.actor_id, note: input.note ?? null,
    })
    return new StepResponse({ before: order, order: updated }, { order, event_id: event.id, sheets: unanswered.map((s) => ({ id: s.id, status: s.status })) })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { desk } = services(container)
    const { created_at: _c, updated_at: _u, deleted_at: _d, ...previous } = undo.order
    await desk.updateDeskOrders(previous)
    await desk.deleteDeskEvents([undo.event_id])
    if (undo.sheets.length) await desk.updateJobSheets(undo.sheets)
  }
)

type MoveResult = { before: { status: string; delivery_fee: number }; order: {
  order_id: string; seller_id: string; customer_id: string; kind: string; items_total: number; delivery_fee: number; completed_at: Date | null
} }

/** Keeps the Medusa order in step, so Mercur's own order screens agree with the desk. */
const syncMedusaOrderStep = createStep(
  "sync-medusa-order",
  async ({ to, result }: { to: DeskStatus; result: MoveResult }, { container }) => {
    const orders = container.resolve(Modules.ORDER)
    const id = result.order.order_id
    if (result.before.delivery_fee !== result.order.delivery_fee) {
      const current = await orders.retrieveOrder(id, { relations: ["shipping_methods"] })
      const method = current.shipping_methods?.[0]
      if (method) await orders.updateOrderShippingMethods([{ id: method.id, amount: result.order.delivery_fee }] as never)
    }
    const status = to === "completed" ? OrderStatus.COMPLETED : to === "cancelled" ? OrderStatus.CANCELED : null
    if (!status) return new StepResponse(null, null)
    await orders.updateOrders([{ id, status, ...(to === "cancelled" ? { canceled_at: new Date() } : {}) }] as never)
    return new StepResponse(null, id)
  },
  async (id, { container }) => {
    if (id) await container.resolve(Modules.ORDER).updateOrders([{ id, status: OrderStatus.PENDING, canceled_at: null }] as never)
  }
)

/** Commission is owed once the job is done and paid. Delivery fees carry none. */
const recordCommissionStep = createStep(
  "record-commission",
  async ({ to, result }: { to: DeskStatus; result: MoveResult }, { container }) => {
    if (to !== "completed") return new StepResponse(null, null)
    const { workshops, payments } = services(container)
    const o = result.order
    const [profile] = await workshops.listWorkshopProfiles({ seller_id: o.seller_id })
    const rate_bps = profile ? (o.kind === "custom" ? profile.commission_custom_bps : profile.commission_catalogue_bps) : 0
    const entry = await payments.createCommissionEntries({
      order_id: o.order_id, seller_id: o.seller_id, base_amount: o.items_total, rate_bps,
      amount: commissionAmount(o.items_total, rate_bps), invoice_month: invoiceMonth(new Date()),
    })
    return new StepResponse(null, entry.id)
  },
  async (id, { container }) => {
    if (id) await services(container).payments.deleteCommissionEntries([id])
  }
)

/** A cancelled order takes its bookings with it, so nobody travels for an item that isn't coming. */
const cancelSiteJobsStep = createStep(
  "cancel-order-site-jobs",
  async ({ to, result }: { to: DeskStatus; result: MoveResult }, { container }) => {
    if (to !== "cancelled") return new StepResponse(null, null)
    const { site } = services(container)
    const open = await site.listSiteJobs({ order_id: result.order.order_id, status: OPEN_JOB }, { take: 100 })
    if (!open.length) return new StepResponse(null, null)
    await site.updateSiteJobs(open.map((j) => ({ id: j.id, status: "cancelled" as const, cancelled_by: "admin" as const, cancel_reason: "The order was cancelled" })))
    return new StepResponse(null, open.map((j) => ({ id: j.id, status: j.status })))
  },
  async (open, { container }) => {
    if (open) await services(container).site.updateSiteJobs(open.map((j) => ({ ...j, cancelled_by: null, cancel_reason: null })))
  }
)

const countRefusalStep = createStep(
  "count-refused-delivery",
  async ({ to, result }: { to: DeskStatus; result: MoveResult }, { container }) => {
    if (to !== "delivery_failed") return new StepResponse(null, null)
    const { phones } = services(container)
    const [buyer] = await phones.listBuyers({ customer_id: result.order.customer_id })
    if (!buyer) return new StepResponse(null, null)
    await phones.updateBuyers({ id: buyer.id, refusals: buyer.refusals + 1 })
    return new StepResponse(null, { id: buyer.id, refusals: buyer.refusals })
  },
  async (previous, { container }) => {
    if (previous) await services(container).phones.updateBuyers(previous)
  }
)

/** The only way an order changes status. */
export const moveOrderWorkflow = createWorkflow("move-metal-order", function (input: MoveOrderInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const result = moveDeskOrderStep(input)
  const change = transform({ input, result }, ({ input, result }) => ({ to: input.to, result }))
  syncMedusaOrderStep(change)
  recordCommissionStep(change)
  cancelSiteJobsStep(change)
  countRefusalStep(change)
  emitEventStep({
    eventName: MetalEvents.ORDER_MOVED,
    data: transform({ input }, ({ input }) => ({ order_id: input.order_id, to: input.to })),
  })
  releaseLockStep({ key })
  return new WorkflowResponse(result.order)
})

const newCodeStep = createStep(
  "new-handover-code",
  async ({ order_id }: { order_id: string }, { container }) => {
    const { desk } = services(container)
    const [order] = await desk.listDeskOrders({ order_id })
    if (!order) throw notFound("Order not found")
    if (order.status !== "ready_for_pickup" && order.status !== "out_for_delivery") {
      throw notAllowed("A new code is only needed while the order is waiting to be handed over")
    }
    await desk.updateDeskOrders({ id: order.id, code: sixDigitCode(), code_attempts: 0 })
    return new StepResponse({ order_id, to: order.status }, { id: order.id, code: order.code, code_attempts: order.code_attempts })
  },
  async (previous, { container }) => {
    if (previous) await services(container).desk.updateDeskOrders(previous)
  }
)

/** Staff send the buyer a fresh code after too many wrong tries. */
export const reissueCodeWorkflow = createWorkflow("reissue-handover-code", function (input: { order_id: string }) {
  const data = newCodeStep(input)
  emitEventStep({ eventName: MetalEvents.ORDER_MOVED, data })
  return new WorkflowResponse(data)
})
