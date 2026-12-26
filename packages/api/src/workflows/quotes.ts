import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, emitEventStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { MercurModules } from "@mercurjs/types"
import { assertTrialLimits, design, sizeLabel, zoneFor, type OrderDraft } from "../lib/basket"
import { deliveryFee, type SizeClass } from "../lib/delivery"
import { invalid, notAllowed, notFound } from "../lib/errors"
import { MetalEvents } from "../lib/events"
import { matchWorkshops } from "../lib/matching"
import { hideContacts } from "../lib/phone"
import { ratingsBySeller } from "../lib/ratings"
import { services } from "../lib/services"
import { jobsInQuote, type SiteKind } from "../lib/site-work"
import { createDeskOrdersWorkflow, type Fulfilment } from "./create-desk-orders"

export type CreateQuoteRequestInput = {
  customer_id: string
  buyer_name: string
  category: string
  item_type: string
  description: string
  width_mm?: number | null
  height_mm?: number | null
  quantity: number
  material: string
  gauge?: string | null
  finish?: string | null
  photos?: string[]
  /** Work the buyer wants priced in the quote. */
  site_work?: SiteKind[]
  site_address: string
  lat?: number | null
  lng?: number | null
  needed_by?: string | null
}

const createRequestStep = createStep(
  "create-quote-request",
  async (input: CreateQuoteRequestInput, { container }) => {
    const { phones, workshops, quotes } = services(container)
    const [buyer] = await phones.listBuyers({ customer_id: input.customer_id })
    if (!buyer) throw notAllowed("Sign in with your phone number first")
    if (buyer.is_blocked) throw notAllowed("This number can't send requests. Call the shop for help.")

    const profiles = await workshops.listWorkshopProfiles({ verified_at: { $ne: null } }, { take: 1000 })
    const sellers = await container
      .resolve<{ listSellers(f: object, c?: object): Promise<{ id: string }[]> }>(MercurModules.SELLER)
      .listSellers({ id: profiles.map((p) => p.seller_id), status: "open" }, { take: 1000 })
    const open = new Set(sellers.map((x) => x.id))
    const ratings = await ratingsBySeller(container)
    const candidates = profiles.filter((p) => open.has(p.seller_id)).map((p) => ({
      seller_id: p.seller_id, categories: (p.categories as unknown as string[] | null) ?? [],
      lat: p.lat, lng: p.lng, rating: ratings.get(p.seller_id)?.average ?? null,
    }))
    const invited = matchWorkshops({ category: input.category, lat: input.lat ?? null, lng: input.lng ?? null }, candidates)
    if (!invited.length) throw invalid("No workshop makes that yet. Choose another category or call the shop.")

    const request = await quotes.createQuoteRequests({
      ...input, buyer_phone: buyer.phone, photos: (input.photos ?? []) as never, site_work: (input.site_work ?? []) as never,
      needed_by: input.needed_by ? new Date(input.needed_by) : null,
    })
    const invites = await quotes.createQuoteInvites(invited.map((seller_id) => ({ request_id: request.id, seller_id })))
    return new StepResponse({ request, seller_ids: invited }, { request: request.id, invites: invites.map((i) => i.id) })
  },
  async (ids, { container }) => {
    if (!ids) return
    const { quotes } = services(container)
    await quotes.deleteQuoteInvites(ids.invites)
    await quotes.deleteQuoteRequests([ids.request])
  }
)

export const createQuoteRequestWorkflow = createWorkflow("create-quote-request", function (input: CreateQuoteRequestInput) {
  const result = createRequestStep(input)
  emitEventStep({
    eventName: MetalEvents.REQUEST_CREATED,
    data: transform({ result }, ({ result }) => ({ request_id: result.request.id, seller_ids: result.seller_ids })),
  })
  return new WorkflowResponse(result)
})

export const QUOTE_LINE_KINDS = ["material", "labour", "finishing", "transport", "installation", "removal", "other"] as const
export type QuoteLine = { kind: (typeof QUOTE_LINE_KINDS)[number]; label: string; amount: number }

export type SendQuoteInput = {
  request_id: string
  seller_id: string
  lines: QuoteLine[]
  deposit_percent: number
  lead_time_days: number
  warranty_days: number
  size_class: SizeClass
  includes_delivery: boolean
  valid_days: number
  notes?: string | null
}

const saveQuoteStep = createStep(
  "save-quote",
  async ({ valid_days, ...input }: SendQuoteInput, { container }) => {
    const { quotes } = services(container)
    const [invite] = await quotes.listQuoteInvites({ request_id: input.request_id, seller_id: input.seller_id })
    const [request] = await quotes.listQuoteRequests({ id: input.request_id })
    if (!invite || !request) throw notFound("Quote request not found")
    if (request.status !== "open") throw notAllowed("The buyer has closed this request")

    const total = input.lines.reduce((sum, l) => sum + l.amount, 0)
    // The buyer couldn't accept a quote over the limit, so the workshop hears about it now.
    await assertTrialLimits(container, [{ seller_id: input.seller_id, items_total: total }], "workshop")

    const data = {
      ...input, lines: input.lines.map((l) => ({ ...l, label: hideContacts(l.label) })) as never, total,
      notes: input.notes ? hideContacts(input.notes) : null,
      valid_until: new Date(Date.now() + valid_days * 86_400_000), status: "sent" as const,
    }
    const [existing] = await quotes.listQuotes({ request_id: input.request_id, seller_id: input.seller_id })
    const quote = existing ? await quotes.updateQuotes({ id: existing.id, ...data }) : await quotes.createQuotes(data)
    return new StepResponse(quote, { id: quote.id, previous: existing as typeof existing | undefined })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { quotes } = services(container)
    if (!undo.previous) return void (await quotes.deleteQuotes([undo.id]))
    const { created_at: _c, updated_at: _u, deleted_at: _d, ...previous } = undo.previous
    await quotes.updateQuotes(previous as never)
  }
)

/** A workshop has one quote per request; sending again replaces it. */
export const sendQuoteWorkflow = createWorkflow("send-quote", function (input: SendQuoteInput) {
  const quote = saveQuoteStep(input)
  emitEventStep({
    eventName: MetalEvents.QUOTE_SENT,
    data: transform({ quote }, ({ quote }) => ({ quote_id: quote.id, request_id: quote.request_id })),
  })
  return new WorkflowResponse(quote)
})

export type AcceptQuoteInput = {
  quote_id: string
  /** When the quote the buyer is looking at was last changed, so they can't accept terms they haven't seen. */
  seen_at?: string
  customer_id: string
  fulfilment: Fulfilment
}

const MILESTONES = ["Deposit received", "Cutting", "Welding", "Finishing", "Ready, balance due"]

const draftFromQuoteStep = createStep("draft-from-quote", async (input: AcceptQuoteInput, { container }) => {
  const { quotes } = services(container)
  const [quote] = await quotes.listQuotes({ id: input.quote_id })
  const [request] = quote ? await quotes.listQuoteRequests({ id: quote.request_id, customer_id: input.customer_id }) : []
  if (!quote || !request) throw notFound("Quote not found")
  if (request.status !== "open" || quote.status !== "sent") throw notAllowed("This quote can't be accepted any more")
  if (new Date(quote.valid_until) < new Date()) {
    throw notAllowed("This quote has expired. Ask the workshop to send it again with today's steel price.")
  }
  if (input.seen_at && +new Date(input.seen_at) !== +new Date(quote.updated_at)) {
    throw notAllowed("The workshop has just changed this quote. Check the new price, then accept it.")
  }
  const { method } = input.fulfilment
  if (method !== "pickup" && !input.fulfilment.site_address) throw invalid("Enter the delivery address")

  const jobs = jobsInQuote(quote.lines as unknown as QuoteLine[])
  if (method === "courier" && jobs.length) {
    throw invalid("This quote includes work at your place, and workshops can't come to another town yet. Choose delivery around Eldoret, or ask the workshop for a quote without it.")
  }

  const zone = await zoneFor(container, method, input.fulfilment.zone_id)
  const fee = !zone || quote.includes_delivery ? 0 : deliveryFee(zone, quote.size_class)
  const total = quote.total + (fee ?? 0)
  const draft: OrderDraft = {
    seller_id: quote.seller_id, kind: "custom", quote_id: quote.id,
    items: [{
      title: request.item_type, subtitle: sizeLabel(request.width_mm, request.height_mm), quantity: 1, unit_price: quote.total,
      metadata: {
        pieces: request.quantity, material: request.material, gauge: request.gauge, finish: request.finish,
        width_mm: request.width_mm, height_mm: request.height_mm, quote_lines: quote.lines, lead_time_days: quote.lead_time_days,
        ...design(request.description, request.photos as unknown as string[] | null),
      },
    }],
    items_total: quote.total, size_class: quote.size_class, delivery_fee: fee ?? 0, delivery_fee_pending: fee === null,
    deposit_required: Math.min(Math.ceil((quote.total * quote.deposit_percent) / 100), total), warranty_days: quote.warranty_days,
    jobs,
  }
  await assertTrialLimits(container, [draft])
  return new StepResponse({ draft, request, quote })
})

const closeRequestStep = createStep(
  "close-quote-request",
  async (
    { request_id, quote_id, order_id, total, deposit }: {
      request_id: string; quote_id: string; order_id: string; total: number; deposit: number
    },
    { container }
  ) => {
    const { quotes } = services(container)
    const others = (await quotes.listQuotes({ request_id, status: "sent" })).filter((q) => q.id !== quote_id)
    await quotes.updateQuoteRequests({ id: request_id, status: "accepted", accepted_quote_id: quote_id, order_id })
    await quotes.updateQuotes({ id: quote_id, status: "accepted" })
    if (others.length) await quotes.updateQuotes(others.map((q) => ({ id: q.id, status: "declined" as const })))
    const milestones = await quotes.createMilestones(
      MILESTONES.map((name, position) => ({
        quote_id, order_id, position, name,
        amount: position === 0 ? deposit : position === MILESTONES.length - 1 ? total - deposit : 0,
      }))
    )
    return new StepResponse(null, { request_id, quote_id, others: others.map((q) => q.id), milestones: milestones.map((m) => m.id) })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { quotes } = services(container)
    await quotes.deleteMilestones(undo.milestones)
    await quotes.updateQuotes([undo.quote_id, ...undo.others].map((id) => ({ id, status: "sent" as const })))
    await quotes.updateQuoteRequests({ id: undo.request_id, status: "open", accepted_quote_id: null, order_id: null })
  }
)

/** Accepting a quote creates exactly one order, for the workshop that sent it. */
export const acceptQuoteWorkflow = createWorkflow("accept-quote", function (input: AcceptQuoteInput) {
  const key = transform({ input }, ({ input }) => `metal-quote:${input.quote_id}`)
  acquireLockStep({ key, timeout: 10, ttl: 60 })
  const drafted = draftFromQuoteStep(input)
  const orders = createDeskOrdersWorkflow.runAsStep({
    input: transform({ input, drafted }, ({ input, drafted }) => ({
      // Keyed by request, so two quotes on one request can't both become orders.
      key: `quote-request:${drafted.request.id}`, customer_id: input.customer_id,
      buyer_name: drafted.request.buyer_name, buyer_phone: drafted.request.buyer_phone,
      // Work at their place needs an address, also when the buyer collects the item.
      // The request's pin comes only with the request's address, so the two never point to different places.
      fulfilment: drafted.draft.jobs?.length && !input.fulfilment.site_address
        ? { ...input.fulfilment, site_address: drafted.request.site_address, lat: drafted.request.lat, lng: drafted.request.lng } : input.fulfilment,
      drafts: [drafted.draft],
    })),
  })
  closeRequestStep(
    transform({ drafted, orders }, ({ drafted, orders }) => ({
      request_id: drafted.request.id, quote_id: drafted.quote.id, order_id: orders[0].order_id,
      total: orders[0].total, deposit: orders[0].deposit_required,
    }))
  )
  emitEventStep({
    eventName: MetalEvents.QUOTE_ACCEPTED,
    data: transform({ input, orders }, ({ input, orders }) => ({ quote_id: input.quote_id, order_id: orders[0].order_id })),
  })
  releaseLockStep({ key })
  return new WorkflowResponse(transform({ orders }, ({ orders }) => orders[0]))
})

const cancelRequestStep = createStep(
  "cancel-quote-request",
  async ({ request_id, customer_id }: { request_id: string; customer_id: string }, { container }) => {
    const { quotes } = services(container)
    const [request] = await quotes.listQuoteRequests({ id: request_id, customer_id })
    if (!request) throw notFound("Quote request not found")
    if (request.status !== "open") throw notAllowed("This request is already closed")
    return new StepResponse(await quotes.updateQuoteRequests({ id: request_id, status: "cancelled" }), request_id)
  },
  async (id, { container }) => {
    if (id) await services(container).quotes.updateQuoteRequests({ id, status: "open" })
  }
)

export const cancelQuoteRequestWorkflow = createWorkflow(
  "cancel-quote-request",
  function (input: { request_id: string; customer_id: string }) {
    return new WorkflowResponse(cancelRequestStep(input))
  }
)

export type PostMessageInput = { request_id: string; seller_id: string; sender: "buyer" | "workshop"; body: string }

const createMessageStep = createStep(
  "create-quote-message",
  async (input: PostMessageInput, { container }) => {
    const { quotes } = services(container)
    const [invite] = await quotes.listQuoteInvites({ request_id: input.request_id, seller_id: input.seller_id })
    const [request] = await quotes.listQuoteRequests({ id: input.request_id })
    if (!invite || !request) throw notFound("Conversation not found")
    if (request.status === "cancelled") throw notAllowed("This request is closed")
    const [accepted] = request.accepted_quote_id
      ? await quotes.listQuotes({ id: request.accepted_quote_id, seller_id: input.seller_id })
      : []
    if (request.status === "accepted" && !accepted) throw notAllowed("The buyer chose another workshop")
    const message = await quotes.createQuoteMessages({ ...input, body: accepted ? input.body : hideContacts(input.body) })
    return new StepResponse(message, message.id)
  },
  async (id, { container }) => {
    if (id) await services(container).quotes.deleteQuoteMessages([id])
  }
)

export const postMessageWorkflow = createWorkflow("post-quote-message", function (input: PostMessageInput) {
  return new WorkflowResponse(createMessageStep(input))
})

export type FinishMilestoneInput = { milestone_id: string; seller_id: string; photos: string[]; note?: string | null }

const finishMilestoneStep = createStep(
  "finish-milestone",
  async (input: FinishMilestoneInput, { container }) => {
    const { quotes, desk } = services(container)
    const [milestone] = await quotes.listMilestones({ id: input.milestone_id })
    const [order] = milestone ? await desk.listDeskOrders({ order_id: milestone.order_id, seller_id: input.seller_id }) : []
    if (!milestone || !order) throw notFound("Step not found")
    if (order.status !== "preparing") throw notAllowed("Start preparing the order before posting progress")
    // The deposit step follows the recorded payments, so nobody finishes it by hand.
    if (milestone.position === 0) throw notAllowed("This step is done when the deposit is recorded under Payments")
    const earlier = await quotes.listMilestones({ order_id: order.order_id, done_at: null, position: { $gt: 0, $lt: milestone.position } }, { order: { position: "ASC" } })
    if (earlier.length) throw notAllowed(`Finish "${earlier[0].name}" first`)
    if (!input.photos.length) throw invalid("Add at least one progress photo")
    const updated = await quotes.updateMilestones({
      id: milestone.id, done_at: new Date(), photos: input.photos as never, note: input.note ?? null,
    })
    return new StepResponse(updated, { id: milestone.id, done_at: milestone.done_at, photos: milestone.photos, note: milestone.note })
  },
  async (previous, { container }) => {
    if (previous) await services(container).quotes.updateMilestones(previous as never)
  }
)

export const finishMilestoneWorkflow = createWorkflow("finish-milestone", function (input: FinishMilestoneInput) {
  const milestone = finishMilestoneStep(input)
  emitEventStep({
    eventName: MetalEvents.MILESTONE_DONE,
    data: transform({ milestone }, ({ milestone }) => ({ milestone_id: milestone.id, order_id: milestone.order_id })),
  })
  return new WorkflowResponse(milestone)
})
