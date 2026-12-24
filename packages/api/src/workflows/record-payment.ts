import type { MedusaContainer } from "@medusajs/framework/types"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, emitEventStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { invalid, notAllowed, notFound } from "../lib/errors"
import { MetalEvents } from "../lib/events"
import { normalizeMpesaCode, paidTotal, paymentKind } from "../lib/payments"
import { services } from "../lib/services"

export type RecordPaymentInput = {
  order_id: string
  amount: number
  method: "cash" | "mpesa_till" | "counter"
  mpesa_code?: string | null
  received_by: string
  recorded_by: string
}

/** The M-Pesa code to keep, or null for cash. One code pays once, for an order or for work at the buyer's place. */
export async function freshMpesaCode(container: MedusaContainer, input: { method: string; mpesa_code?: string | null }) {
  if (input.method !== "mpesa_till") return null
  const code = normalizeMpesaCode(input.mpesa_code ?? "")
  if (!code) throw invalid("Enter the 10-character M-Pesa code from the message")
  const [used] = await services(container).payments.listPaymentRecords({ mpesa_code: code, voided_at: null })
  if (used) throw invalid("That M-Pesa code is already recorded")
  return code
}

const createPaymentStep = createStep(
  "create-payment-record",
  async (input: RecordPaymentInput, { container }) => {
    const { desk, payments } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id })
    if (!order) throw notFound("Order not found")
    if (["cancelled", "completed"].includes(order.status)) throw notAllowed(`This order is already ${order.status}`)
    if (order.status === "placed") throw notAllowed("Confirm the order with the buyer before taking money")

    const paid = paidTotal(await payments.listPaymentRecords({ order_id: order.order_id }, { take: 1000 }))
    const due = order.total - paid
    if (input.amount > due) throw invalid(`Only KES ${due.toLocaleString("en-KE")} is still due on this order`)

    const mpesa_code = await freshMpesaCode(container, input)

    const record = await payments.createPaymentRecords({
      order_id: order.order_id, seller_id: order.seller_id, amount: input.amount, method: input.method,
      kind: paymentKind(input.amount, paid, order.total), mpesa_code,
      received_by: input.received_by, recorded_by: input.recorded_by, received_at: new Date(),
    })
    return new StepResponse(record, record.id)
  },
  async (id, { container }) => {
    if (id) await services(container).payments.deletePaymentRecords([id])
  }
)

export const recordPaymentWorkflow = createWorkflow("record-metal-payment", function (input: RecordPaymentInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const payment = createPaymentStep(input)
  emitEventStep({
    eventName: MetalEvents.PAYMENT_RECORDED,
    data: transform({ payment }, ({ payment }) => ({ payment_id: payment.id, order_id: payment.order_id })),
  })
  releaseLockStep({ key })
  return new WorkflowResponse(payment)
})

const voidPaymentStep = createStep(
  "void-payment-record",
  async ({ payment_id, reason }: { payment_id: string; reason: string }, { container }) => {
    const { desk, payments } = services(container)
    const [payment] = await payments.listPaymentRecords({ id: payment_id })
    if (!payment) throw notFound("Payment not found")
    if (payment.voided_at) throw notAllowed("That payment is already cancelled")
    const [order] = await desk.listDeskOrders({ order_id: payment.order_id })
    // A payment for work at the buyer's place is recorded as the work is finished, and has no order of its own.
    if (!order) throw notAllowed("This work is finished, so its payment is final")
    if (order.status === "completed") throw notAllowed("The order is completed, so its payments are final")
    const voided = await payments.updatePaymentRecords({ id: payment_id, voided_at: new Date(), void_reason: reason })
    return new StepResponse(voided, payment_id)
  },
  async (id, { container }) => {
    if (id) await services(container).payments.updatePaymentRecords({ id, voided_at: null, void_reason: null })
  }
)

/** Payments are never deleted, only voided with a reason, so the cash trail stays complete. */
export const voidPaymentWorkflow = createWorkflow(
  "void-metal-payment",
  function (input: { payment_id: string; reason: string }) {
    return new WorkflowResponse(voidPaymentStep(input))
  }
)
