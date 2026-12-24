import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { MedusaContainer } from "@medusajs/framework/types"
import { acquireLockStep, emitEventStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { commissionAmount, invoiceMonth } from "../lib/commission"
import { invalid, notAllowed, notFound, ruled } from "../lib/errors"
import { MetalEvents } from "../lib/events"
import type { Actor, DeskStatus } from "../lib/order-status"
import { services } from "../lib/services"
import {
  askableKinds, assertFinish, assertRepairPrice, offerStatus, OPEN_JOB, warrantyAfter, type JobStatus, type ServiceRates, type SiteKind,
} from "../lib/site-work"
import { freshMpesaCode } from "./record-payment"

export type SaveSiteServiceInput = ServiceRates & { seller_id: string; kind: SiteKind }

const saveServiceStep = createStep(
  "save-site-service",
  async (input: SaveSiteServiceInput, { container }) => {
    const { site } = services(container)
    const [existing] = await site.listSiteServices({ seller_id: input.seller_id, kind: input.kind })
    const saved = existing ? await site.updateSiteServices({ id: existing.id, ...input }) : await site.createSiteServices(input)
    return new StepResponse(saved, { id: saved.id, previous: existing as typeof existing | undefined })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { site } = services(container)
    if (!undo.previous) return void (await site.deleteSiteServices([undo.id]))
    const { created_at: _c, updated_at: _u, deleted_at: _d, ...previous } = undo.previous
    await site.updateSiteServices(previous)
  }
)

export const saveSiteServiceWorkflow = createWorkflow("save-site-service", function (input: SaveSiteServiceInput) {
  return new WorkflowResponse(saveServiceStep(input))
})

export type AskSiteJobInput = {
  order_id: string; customer_id: string; kind: SiteKind; covers: string; files: string[]
  site_address: string; lat?: number | null; lng?: number | null; wanted_on?: string | null
}

const askStep = createStep(
  "ask-site-job",
  async (input: AskSiteJobInput, { container }) => {
    const { desk, site, phones } = services(container)
    const [order] = await desk.listDeskOrders({ order_id: input.order_id, customer_id: input.customer_id })
    if (!order) throw notFound("Order not found")
    const [buyer] = await phones.listBuyers({ customer_id: input.customer_id })
    if (buyer?.is_blocked) throw notAllowed("This number can't send requests. Call the shop for help.")
    const [offered, open] = await Promise.all([
      site.listSiteServices({ seller_id: order.seller_id }), site.listSiteJobs({ order_id: order.order_id, status: OPEN_JOB }),
    ])
    if (!askableKinds(order.status as DeskStatus, offered, open.map((j) => j.kind), order.method).includes(input.kind)) {
      throw notAllowed(open.some((j) => j.kind === input.kind) ? "You have already asked for this. The workshop will answer you." : "You can't ask for this on this order. Call the shop for help.")
    }
    const job = await site.createSiteJobs({ ...input, files: input.files as never, seller_id: order.seller_id, with_order: false, status: "asked" as const, price: null })
    return new StepResponse({ job_id: job.id, order_id: job.order_id }, job.id)
  },
  async (id, { container }) => {
    if (id) await services(container).site.deleteSiteJobs([id])
  }
)

/** A buyer asks for a repair, fitting or upkeep on something they ordered. */
export const askSiteJobWorkflow = createWorkflow("ask-site-job", function (input: AskSiteJobInput) {
  // The same lock as a status change, so work can't be booked on an order that is being cancelled.
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const asked = askStep(input)
  emitEventStep({ eventName: MetalEvents.SITE_ASKED, data: asked })
  releaseLockStep({ key })
  return new WorkflowResponse(asked)
})

/** The routes have already checked that this person may see the order. */
async function loadJob(container: MedusaContainer, { job_id, order_id }: { job_id: string; order_id: string }) {
  const { desk, site } = services(container)
  const [job] = await site.listSiteJobs({ id: job_id, order_id })
  const [order] = job ? await desk.listDeskOrders({ order_id }) : []
  if (!job || !order) throw notFound("That work wasn't found")
  return { job, order }
}
type Job = Awaited<ReturnType<typeof loadJob>>["job"]
const before = ({ created_at: _c, updated_at: _u, deleted_at: _d, ...job }: Job) => job
const restore = async (container: MedusaContainer, job: ReturnType<typeof before>) => {
  await services(container).site.updateSiteJobs(job)
}

export type OfferSiteJobInput = { job_id: string; order_id: string; price: number; visit_on?: string | null; note?: string | null }

const offerStep = createStep(
  "offer-site-job",
  async (input: OfferSiteJobInput, { container }) => {
    const { job, order } = await loadJob(container, input)
    const note = input.note ?? null
    const status = ruled(() => {
      assertRepairPrice(job.kind, input.price, note, order.warranty_until)
      return offerStatus(job as { status: JobStatus; price: number | null }, input.price)
    })
    await services(container).site.updateSiteJobs({
      id: job.id, status, price: input.price, visit_on: input.visit_on ?? null, offer_note: note,
      agreed_at: status === "agreed" ? job.agreed_at ?? new Date() : null, answered_by: status === "agreed" ? job.answered_by : null,
    })
    return new StepResponse({ job_id: job.id, order_id: job.order_id }, before(job))
  },
  async (job, { container }) => { if (job) await restore(container, job) }
)

/** The workshop names its price and a day. A new price waits for the buyer, and free work is booked at once. */
export const offerSiteJobWorkflow = createWorkflow("offer-site-job", function (input: OfferSiteJobInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const offered = offerStep(input)
  emitEventStep({ eventName: MetalEvents.SITE_OFFERED, data: offered })
  releaseLockStep({ key })
  return new WorkflowResponse(offered)
})

export type AnswerSiteJobInput = { job_id: string; order_id: string; actor: Actor; note?: string | null } & (
  | { answer: "agreed"; price: number } | { answer: "cancelled" }
)

const answerStep = createStep(
  "answer-site-job",
  async (input: AnswerSiteJobInput, { container }) => {
    const { job } = await loadJob(container, input)
    const { site } = services(container)
    if (input.answer === "agreed") {
      if (input.actor === "workshop") throw notAllowed("Only the buyer can agree to a price")
      if (job.status !== "offered") throw notAllowed(job.status === "asked" ? "The workshop hasn't named a price yet" : "This has already been answered")
      if (job.price !== input.price) throw notAllowed("The workshop has just changed this price. Check it, then answer.")
      await site.updateSiteJobs({ id: job.id, status: "agreed", answered_by: input.actor, agreed_at: new Date() })
    } else {
      if (!OPEN_JOB.includes(job.status as JobStatus)) throw notAllowed(job.status === "done" ? "This work is already done" : "This is already cancelled")
      await site.updateSiteJobs({ id: job.id, status: "cancelled", cancelled_by: input.actor, cancel_reason: input.note ?? null })
    }
    return new StepResponse({ job_id: job.id, order_id: job.order_id, by: input.actor }, before(job))
  },
  async (job, { container }) => { if (job) await restore(container, job) }
)

/** The buyer says yes to the price, or anyone calls the work off with a reason. */
export const answerSiteJobWorkflow = createWorkflow("answer-site-job", function (input: AnswerSiteJobInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const data = answerStep(input)
  emitEventStep({
    eventName: transform({ input }, ({ input }) => (input.answer === "agreed" ? MetalEvents.SITE_ANSWERED : MetalEvents.SITE_CANCELLED)) as unknown as string,
    data,
  })
  releaseLockStep({ key })
  return new WorkflowResponse(data)
})

export type FinishSiteJobInput = {
  job_id: string; order_id: string; recorded_by: string; photos: string[]; note?: string | null
  payment?: { method: "cash" | "mpesa_till" | "counter"; mpesa_code?: string | null; received_by: string } | null
}

const finishStep = createStep(
  "finish-site-job",
  async (input: FinishSiteJobInput, { container }) => {
    const { job, order } = await loadJob(container, input)
    const { desk, payments, site, workshops } = services(container)
    const price = job.price ?? 0
    ruled(() => assertFinish(job as Parameters<typeof assertFinish>[0], order.status as DeskStatus, input.payment ? price : null))
    if (job.kind !== "measuring" && !input.photos.length) throw invalid("Add a photo of the finished work")

    const undo = { job: before(job), warranty: null as null | { id: string; warranty_until: Date | null }, payment: null as string | null, commission: null as string | null }
    const now = new Date()
    const mpesa_code = price && input.payment ? await freshMpesaCode(container, input.payment) : null
    if (price && input.payment) {
      const payment = await payments.createPaymentRecords({
        order_id: job.id, seller_id: job.seller_id, amount: price, method: input.payment.method, kind: "full", mpesa_code,
        received_by: input.payment.received_by, recorded_by: input.recorded_by, received_at: now,
      })
      undo.payment = payment.id
      const [profile] = await workshops.listWorkshopProfiles({ seller_id: job.seller_id })
      // This is labour like a custom job, so it carries that rate.
      const rate_bps = profile?.commission_custom_bps ?? 0
      const entry = await payments.createCommissionEntries({
        order_id: job.id, seller_id: job.seller_id, base_amount: price, rate_bps, amount: commissionAmount(price, rate_bps), invoice_month: invoiceMonth(now),
      })
      undo.commission = entry.id
    }
    const warranty_until = warrantyAfter(job.kind, order.warranty_until, order.warranty_days, now)
    if (warranty_until && +warranty_until !== +new Date(order.warranty_until ?? 0)) {
      undo.warranty = { id: order.id, warranty_until: order.warranty_until }
      await desk.updateDeskOrders({ id: order.id, warranty_until })
    }
    await site.updateSiteJobs({ id: job.id, status: "done", done_at: now, done_note: input.note ?? null, done_photos: input.photos as never })
    return new StepResponse({ job_id: job.id, order_id: job.order_id }, undo)
  },
  async (undo, { container }) => {
    if (!undo) return
    const { desk, payments } = services(container)
    await restore(container, undo.job)
    if (undo.warranty) await desk.updateDeskOrders(undo.warranty)
    if (undo.payment) await payments.deletePaymentRecords([undo.payment])
    if (undo.commission) await payments.deleteCommissionEntries([undo.commission])
  }
)

/** The workshop shows the finished work and records what the buyer paid for it, in one go. */
export const finishSiteJobWorkflow = createWorkflow("finish-site-job", function (input: FinishSiteJobInput) {
  const key = transform({ input }, ({ input }) => `metal-order:${input.order_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const done = finishStep(input)
  emitEventStep({ eventName: MetalEvents.SITE_DONE, data: done })
  releaseLockStep({ key })
  return new WorkflowResponse(done)
})
