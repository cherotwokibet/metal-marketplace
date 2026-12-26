import { z } from "zod"
import { STAFF_ROLES } from "./access"
import { SIZE_CLASSES } from "./delivery"
import { normalizeKenyanPhone } from "./phone"
import { SITE_KINDS, WITH_ORDER } from "./site-work"

export const fileBaseUrl = () => process.env.S3_FILE_URL || process.env.FILE_BACKEND_URL || "http://localhost:9000/static"

/** Only files uploaded here are accepted, so nobody can plant links to other sites. */
export const photo = z.string().max(500).refine((u) => u.startsWith(`${fileBaseUrl()}/`), "Upload the photo first")
export const photos = z.array(photo).max(8, "Send 8 files at most").default([])

const text = (max: number) => z.string().trim().min(1, "This can't be empty").max(max)
export const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((v) => v || null)
export const kes = z.number().int("Use whole shillings").min(0).max(50_000_000)
const nairobiDay = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(at)
const mm = z.number().int().min(1).max(50_000)
const OUTSIDE = "The pin isn't in Kenya. Move it and try again."
const lat = z.number().min(-5.5, OUTSIDE).max(5.5, OUTSIDE).nullish()
const lng = z.number().min(33, OUTSIDE).max(42.5, OUTSIDE).nullish()
/** Half a pin points nowhere, so both numbers come together or not at all. */
const wholePin = (p: { lat?: number | null; lng?: number | null }) => (p.lat ?? null) === null ? (p.lng ?? null) === null : (p.lng ?? null) !== null
const HALF = "Put the pin on the map again"
/** Only the links that Google's Share button makes. */
export const placeLink = z.object({ link: z.string().max(500).regex(/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w-]+$/, "Paste a link from Google Maps") })

export const phone = z.string().max(20).transform((value, ctx) => {
  const normal = normalizeKenyanPhone(value)
  if (!normal) {
    ctx.addIssue({ code: "custom", message: "Enter a Kenyan mobile number, like 0712 345 678" })
    return z.NEVER
  }
  return normal
})

export const requestCode = z.object({ phone })
export const verifyCode = z.object({ phone, code: z.string().regex(/^\d{6}$/, "Enter the 6 digits"), name: optionalText(80) })

const line = z.object({
  offer_id: text(60), quantity: z.number().int().min(1).max(5000), width_mm: mm.nullish(), height_mm: mm.nullish(),
  services: z.array(z.enum(WITH_ORDER)).max(WITH_ORDER.length).default([]),
})
const basket = <T extends z.ZodType>(of: T) => z.array(of).min(1, "Your basket is empty").max(50)
const lines = basket(line)
/** Any address here is checked again in the workflow, because pictures that are already on an item can stay. */
export const productMedia = z.object({ media: z.array(z.url().max(500)).max(12, "An item can have 12 pictures and videos") })
export const offerMedia = z.object({ media: z.array(photo).max(12, "An item can have 12 pictures and videos") })

/** What the buyer wants different, in words, pictures and videos. */
const designedLines = basket(line.extend({ design_note: optionalText(2000), design_files: photos }))
const method = z.enum(["pickup", "delivery", "courier"])
/** A pin goes with a written address, so an order they collect never gives the workshop their home. */
const fulfilment = z.object({
  method, zone_id: optionalText(60), site_address: optionalText(300), lat, lng, note: optionalText(500),
}).refine(wholePin, HALF).refine((f) => !!f.site_address || (f.lat ?? null) === null, "Type the address that goes with the pin")

export const priceRequest = z.object({ lines, method, zone_id: optionalText(60) })
export const placeOrder = z.object({ key: z.uuid(), buyer_name: text(80), lines: designedLines, fulfilment })
export const reason = z.object({ reason: text(500) })
export const review = z.object({ rating: z.number().int().min(1).max(5), note: optionalText(1000) })
export const dispute = z.object({ reason: text(2000), photos })

export const quoteRequest = z.object({
  buyer_name: text(80), category: text(80), item_type: text(120), description: text(3000),
  width_mm: mm.nullish(), height_mm: mm.nullish(), quantity: z.number().int().min(1).max(5000).default(1),
  material: text(60), gauge: optionalText(60), finish: optionalText(60), photos,
  site_work: z.array(z.enum(["installation", "removal"])).max(2).default([]),
  site_address: text(300), lat, lng, needed_by: z.iso.date().refine((d) => d >= nairobiDay(new Date()), "Choose a date from today on").nullish(),
}).refine(wholePin, HALF)
export const acceptQuote = z.object({ fulfilment, seen_at: z.iso.datetime() })
export const message = z.object({ body: text(2000), seller_id: optionalText(60) })

export const orderMessage = z.object({ body: z.string().trim().max(2000).default(""), files: photos })
  .refine((m) => m.body || m.files.length, "Write a message or add a picture")

const today = () => nairobiDay(new Date())
export const jobSheet = z.object({
  work: text(3000), materials: text(500), finish: text(300), extras: optionalText(1000), files: photos,
  ready_by: z.iso.date().refine((d) => d >= today(), "Choose a date from today on"),
  price_change: z.number().int("Use whole shillings").min(-50_000_000).max(50_000_000).default(0), price_reason: optionalText(300),
  deposit_required: kes.default(0),
}).refine((s) => !s.price_change || s.price_reason, "Say why the price changes")
const answer = { sheet_id: text(60), answer: z.enum(["agreed", "changes"]) }
export const sheetAnswer = z.object({ ...answer, note: optionalText(1000) })
  .refine((a) => a.answer === "agreed" || a.note, "Say what should change")
export const staffSheetAnswer = z.object({ ...answer, note: text(1000) })

export const sendQuote = z.object({
  lines: z.array(z.object({
    kind: z.enum(["material", "labour", "finishing", "transport", "installation", "removal", "other"]), label: text(120), amount: kes.min(1),
  })).min(1, "Add at least one line").max(20),
  deposit_percent: z.number().int().min(0).max(100).default(50),
  lead_time_days: z.number().int().min(1).max(180),
  warranty_days: z.number().int().min(30, "The minimum warranty is 30 days").max(730).default(30),
  size_class: z.enum(SIZE_CLASSES), includes_delivery: z.boolean().default(false),
  valid_days: z.number().int().min(1).max(30).default(7), notes: optionalText(1000),
})
export const milestone = z.object({ photos, note: optionalText(500) })

export const moveOrder = z.object({
  to: z.enum(["confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "completed", "cancelled", "delivery_failed"]),
  note: z.string().trim().max(500).optional(), code: z.string().max(6).optional(),
  rider_name: z.string().trim().max(80).optional(), rider_phone: z.string().trim().max(40).optional(),
  proof_photo_url: photo.nullish(), delivery_fee: kes.optional(), deposit_required: kes.optional(),
})
export const payment = z.object({
  amount: kes.min(1), method: z.enum(["cash", "mpesa_till", "counter"]), mpesa_code: optionalText(20), received_by: text(80),
})

const dayAhead = z.iso.date().refine((d) => d >= today(), "Choose a date from today on")
export const siteService = z.object({
  kind: z.enum(SITE_KINDS), is_active: z.boolean(), note: optionalText(300),
  rate_s: kes.nullable().default(null), rate_m: kes.nullable().default(null), rate_l: kes.nullable().default(null), rate_xl: kes.nullable().default(null),
})
export const askSiteJob = z.object({
  kind: z.enum(SITE_KINDS), covers: text(1000), files: photos, site_address: text(300), lat, lng, wanted_on: dayAhead.nullish(),
}).refine(wholePin, HALF)
export const offerSiteJob = z.object({ price: kes, visit_on: dayAhead.nullish(), note: optionalText(500) })
/** `price` is the one the buyer is looking at, so they can't say yes to another. */
const siteAnswer = z.discriminatedUnion("answer", [
  z.object({ answer: z.literal("agreed"), price: kes, note: optionalText(500) }),
  z.object({ answer: z.literal("cancelled"), note: text(500) }),
])
export const answerSiteJob = siteAnswer
export const staffAnswerSiteJob = siteAnswer.refine((a) => a.note, "Say how the buyer told you")
export const finishSiteJob = z.object({
  photos, note: optionalText(500),
  payment: payment.omit({ amount: true }).nullish(),
})

const nullableMm = mm.nullable().default(null)
export const offerPricing = z.object({
  mode: z.enum(["fixed", "per_sqft", "per_metre"]), rate: kes.min(1, "Enter a price above 0"), min_charge: kes.default(0),
  min_width_mm: nullableMm, max_width_mm: nullableMm, min_height_mm: nullableMm, max_height_mm: nullableMm,
  size_class: z.enum(SIZE_CLASSES), lead_time_days: z.number().int().min(0).max(180),
  material: optionalText(60), gauge: optionalText(60), finish: optionalText(60),
})

export const newOffer = offerPricing.extend({ variant_id: text(60) })

// These save part of a profile, so a field that isn't sent must stay undefined and untouched.
const patchText = (max: number) => z.string().trim().max(max).nullable().optional()
const workshopFields = z.object({
  phone: phone.nullable().optional(), till_number: z.string().regex(/^\d{5,7}$/, "Enter the till number").nullable().optional(),
  address: patchText(200), opening_hours: patchText(120), lat, lng,
  categories: z.array(text(80)).max(20).optional(), work_photos: z.array(photo).max(24).optional(),
})
export const workshopSelf = workshopFields.refine(wholePin, HALF)
export const workshopAdmin = workshopFields.extend({
  owner_name: patchText(120), owner_id_number: z.string().regex(/^\d{6,10}$/, "Enter the national ID number").nullable().optional(),
  kra_pin: z.string().trim().toUpperCase().regex(/^[AP]\d{9}[A-Z]$/, "A KRA PIN looks like A123456789B").nullable().optional(),
  is_vat_registered: z.boolean().optional(), is_anchor: z.boolean().optional(),
  visit_date: z.iso.date().transform((d) => new Date(d)).nullable().optional(), visit_note: patchText(2000),
  trial_order_limit: kes.nullable().optional(),
  commission_catalogue_bps: z.number().int().min(0).max(5000).optional(),
  commission_custom_bps: z.number().int().min(0).max(5000).optional(),
}).refine(wholePin, HALF)

const rate = kes.nullable()
export const zone = z.object({
  id: z.string().max(60).optional(), name: text(80), areas: optionalText(300), kind: z.enum(["delivery", "courier"]),
  rate_s: rate, rate_m: rate, rate_l: rate, rate_xl: rate, is_active: z.boolean().default(true),
})
export const resolution = z.object({ resolution: text(2000) })
export const reply = z.object({ workshop_reply: text(2000) })
export const commissionStatus = z.object({
  seller_id: text(60), month: z.string().regex(/^\d{4}-\d{2}$/), status: z.enum(["invoiced", "paid"]),
})
export const blocked = z.object({ is_blocked: z.boolean() })
export const upload = z.object({
  files: z.array(z.object({ name: text(120), data: z.string().max(8_000_000, "That file is over 5 MB") })).min(1).max(8),
})
export const documentUpload = upload.extend({ kind: z.enum(["national_id", "permit", "kra_certificate", "other"]) })

export const staffRole = z.object({ role: z.enum(STAFF_ROLES) })
