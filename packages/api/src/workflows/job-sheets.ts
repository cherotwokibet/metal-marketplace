import { Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, emitEventStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { SHEET_STAGES, sheetTotals, worthAnAlert, type SheetStatus } from "../lib/agreement"
import { assertTrialLimits } from "../lib/basket"
import { notAllowed, notFound, ruled } from "../lib/errors"
import { MetalEvents } from "../lib/events"
import type { Actor } from "../lib/order-status"
import { paidTotal } from "../lib/payments"
import { services } from "../lib/services"

export type SendJobSheetInput = {
  order_id: string
  sent_by: string
  work: string
  materials: string
  finish: string
  extras?: string | null
  ready_by: string
  files: string[]
  price_change: number
  price_reason?: string | null
  deposit_required: number
}

const saveSheetStep = createStep(
  "save-job-sheet",
  async (input: SendJobSheetInput, { container }) => {
    const { desk, payments } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id })
    if (!order) throw notFound("Order not found")
    if (!SHEET_STAGES.includes(order.status)) throw notAllowed("A job sheet can be sent after the order is confirmed and until the item is ready")
    const paid = paidTotal(await payments.listPaymentRecords({ order_id: order.order_id }, { take: 1000 }))
    const { items_total, total } = ruled(() => sheetTotals(order, input, paid))
    if (input.price_change > 0) await assertTrialLimits(container, [{ seller_id: order.seller_id, items_total }], "workshop")

    const earlier = await desk.listJobSheets({ order_id: order.order_id }, { take: 1000 })
    // The sheet that was agreed stands until the buyer agrees to this one.
    const open = earlier.filter((s) => s.status === "sent" || s.status === "changes")
    if (open.length) await desk.updateJobSheets(open.map((s) => ({ id: s.id, status: "replaced" as const })))
    const sheet = await desk.createJobSheets({
      ...input, files: input.files as never, total, version: Math.max(0, ...earlier.map((s) => s.version)) + 1,
    })
    return new StepResponse(sheet, { id: sheet.id, open: open.map((s) => ({ id: s.id, status: s.status })) })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { desk } = services(container)
    await desk.deleteJobSheets([undo.id])
    if (undo.open.length) await desk.updateJobSheets(undo.open)
  }
)

export const sendJobSheetWorkflow = createWorkflow("send-job-sheet", function (input: SendJobSheetInput) {
  // The same lock as a status change, so a sheet can't land while work is being started.
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const sheet = saveSheetStep(input)
  emitEventStep({ eventName: MetalEvents.SHEET_SENT, data: transform({ input }, ({ input }) => ({ order_id: input.order_id })) })
  releaseLockStep({ key })
  return new WorkflowResponse(sheet)
})

export type AnswerJobSheetInput = {
  order_id: string
  sheet_id: string
  answer: "agreed" | "changes"
  note?: string | null
  actor: "buyer" | "admin"
  actor_id: string
}

const answerSheetStep = createStep(
  "answer-job-sheet",
  async (input: AnswerJobSheetInput, { container }) => {
    const { desk, payments, quotes } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id })
    const sheets = order ? await desk.listJobSheets({ order_id: input.order_id }, { take: 1000 }) : []
    const sheet = sheets.find((s) => s.id === input.sheet_id)
    if (!order || !sheet) throw notFound("Job sheet not found")
    if (sheet.status === "replaced") throw notAllowed("The workshop has sent a newer job sheet. Check that one, then answer.")
    if (sheet.status !== "sent") throw notAllowed("This job sheet has already been answered")
    if (!SHEET_STAGES.includes(order.status)) throw notAllowed("This order has moved on, so the job sheet can't be answered any more")

    const answer = {
      id: sheet.id, status: input.answer as SheetStatus, answer_note: input.note ?? null,
      answered_by: input.actor, answered_by_id: input.actor_id, answered_at: new Date(),
    }
    const before = {
      sheets: [{ id: sheet.id, status: sheet.status, answer_note: null, answered_by: null, answered_by_id: null, answered_at: null }] as object[],
      order: null as object | null, milestones: [] as { id: string; amount: number }[],
    }
    if (input.answer === "changes") {
      await desk.updateJobSheets(answer)
      return new StepResponse({ price_change: 0, reason: null as string | null, order_id: order.order_id }, before)
    }

    const paid = paidTotal(await payments.listPaymentRecords({ order_id: order.order_id }, { take: 1000 }))
    const totals = ruled(() => sheetTotals(order, sheet, paid))
    // The buyer said yes to the total on the sheet, and to no other.
    if (totals.total !== sheet.total) throw notAllowed("The order's price has changed since this sheet. Ask the workshop to send it again.")
    const old = sheets.filter((s) => s.status === "agreed")
    const milestones = await quotes.listMilestones({ order_id: order.order_id }, { order: { position: "ASC" } })

    before.order = { id: order.id, items_total: order.items_total, total: order.total, deposit_required: order.deposit_required }
    before.sheets.push(...old.map((s) => ({ id: s.id, status: s.status })))
    await desk.updateJobSheets([answer, ...old.map((s) => ({ id: s.id, status: "replaced" as const }))])
    await desk.updateDeskOrders({ id: order.id, ...totals })
    if (milestones.length > 1) {
      const [first, last] = [milestones[0], milestones[milestones.length - 1]]
      before.milestones = [first, last].map((m) => ({ id: m.id, amount: m.amount }))
      await quotes.updateMilestones([
        { id: first.id, amount: totals.deposit_required }, { id: last.id, amount: totals.total - totals.deposit_required },
      ])
    }
    return new StepResponse({ price_change: sheet.price_change, reason: sheet.price_reason, order_id: order.order_id }, before)
  },
  async (before, { container }) => {
    if (!before) return
    const { desk, quotes } = services(container)
    await desk.updateJobSheets(before.sheets as never)
    if (before.order) await desk.updateDeskOrders(before.order as never)
    if (before.milestones.length) await quotes.updateMilestones(before.milestones)
  }
)

/** An agreed price change is its own line, so the order still shows what each thing cost. */
const addPriceLineStep = createStep(
  "add-agreed-price-line",
  async ({ order_id, price_change, reason }: { order_id: string; price_change: number; reason: string | null }, { container }) => {
    if (!price_change) return new StepResponse(null, null)
    const [line] = await container.resolve(Modules.ORDER).createOrderLineItems(order_id, [{
      title: price_change > 0 ? "Extra work agreed" : "Price reduction agreed", subtitle: reason ?? undefined,
      quantity: 1, unit_price: price_change, requires_shipping: false,
    }] as never)
    return new StepResponse(null, line.id)
  },
  async (id, { container }) => {
    if (id) await container.resolve(Modules.ORDER).deleteOrderLineItems([id])
  }
)

/** The buyer agrees or asks for changes. Agreeing also puts the sheet's price and deposit on the order. */
export const answerJobSheetWorkflow = createWorkflow("answer-job-sheet", function (input: AnswerJobSheetInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const change = answerSheetStep(input)
  addPriceLineStep(change)
  emitEventStep({
    eventName: MetalEvents.SHEET_ANSWERED,
    data: transform({ input }, ({ input }) => ({ order_id: input.order_id, answer: input.answer })),
  })
  releaseLockStep({ key })
  return new WorkflowResponse(change)
})

export type PostOrderMessageInput = { order_id: string; sender: Actor; sender_id: string; body: string; files: string[] }

const postOrderMessageStep = createStep(
  "post-order-message",
  async (input: PostOrderMessageInput, { container }) => {
    const { desk } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id })
    if (!order) throw notFound("Order not found")
    const [previous] = await desk.listOrderMessages({ order_id: input.order_id }, { order: { created_at: "DESC" }, take: 1 })
    const message = await desk.createOrderMessages({ ...input, files: input.files as never })
    // New pictures before work starts change what is being asked for, so they have to be agreed too.
    const nowRequired = input.sender === "buyer" && input.files.length > 0 && !order.agreement_required && ["placed", "confirmed"].includes(order.status)
    if (nowRequired) await desk.updateDeskOrders({ id: order.id, agreement_required: true })
    return new StepResponse(
      { message, alert: worthAnAlert(previous, input.sender) }, { message: message.id, order: nowRequired ? order.id : null }
    )
  },
  async (undo, { container }) => {
    if (!undo) return
    const { desk } = services(container)
    await desk.deleteOrderMessages([undo.message])
    if (undo.order) await desk.updateDeskOrders({ id: undo.order, agreement_required: false })
  }
)

export const postOrderMessageWorkflow = createWorkflow("post-order-message", function (input: PostOrderMessageInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const posted = postOrderMessageStep(input)
  emitEventStep({
    eventName: MetalEvents.MESSAGE_POSTED,
    data: transform({ input, posted }, ({ input, posted }) => ({ order_id: input.order_id, sender: input.sender, alert: posted.alert })),
  })
  releaseLockStep({ key })
  return new WorkflowResponse(posted.message)
})
