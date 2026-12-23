import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { invalid } from "../lib/errors"
import { PRICING_MODES } from "../lib/pricing"
import { services } from "../lib/services"

export type WorkshopProfileInput = {
  seller_id: string
  owner_name?: string | null
  owner_id_number?: string | null
  kra_pin?: string | null
  is_vat_registered?: boolean
  is_anchor?: boolean
  phone?: string | null
  till_number?: string | null
  address?: string | null
  opening_hours?: string | null
  lat?: number | null
  lng?: number | null
  categories?: string[]
  work_photos?: string[]
  documents?: { kind: string; file_id: string; name: string }[]
  visit_date?: Date | null
  visit_note?: string | null
  trial_order_limit?: number | null
  commission_catalogue_bps?: number
  commission_custom_bps?: number
  verified_at?: Date | null
  verified_by?: string | null
  trial_ends_at?: Date | null
}

const saveProfileStep = createStep(
  "save-workshop-profile",
  async (input: WorkshopProfileInput, { container }) => {
    const { workshops } = services(container)
    const [existing] = await workshops.listWorkshopProfiles({ seller_id: input.seller_id })
    const saved: unknown = existing
      ? await workshops.updateWorkshopProfiles({ id: existing.id, ...input } as never)
      : await workshops.createWorkshopProfiles(input as never)
    const profile = saved as typeof existing
    return new StepResponse(profile, { id: profile.id, previous: existing as typeof existing | undefined })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { workshops } = services(container)
    if (!undo.previous) return void (await workshops.deleteWorkshopProfiles([undo.id]))
    const { created_at: _c, updated_at: _u, deleted_at: _d, ...previous } = undo.previous
    await workshops.updateWorkshopProfiles(previous as never)
  }
)

export const saveWorkshopProfileWorkflow = createWorkflow("save-workshop-profile", function (input: WorkshopProfileInput) {
  return new WorkflowResponse(saveProfileStep(input))
})

export const TRIAL_DAYS = 60
export const TRIAL_ORDER_LIMIT = 100_000

const verifyWorkshopStep = createStep(
  "verify-workshop",
  async ({ seller_id, verified_by }: { seller_id: string; verified_by: string }, { container }) => {
    const { workshops } = services(container)
    const [p] = await workshops.listWorkshopProfiles({ seller_id })
    const kinds = new Set(((p?.documents as unknown as { kind: string }[] | null) ?? []).map((d) => d.kind))
    const missing = [
      !p?.owner_name && "owner's name",
      !p?.owner_id_number && "owner's ID number",
      !p?.kra_pin && "KRA PIN",
      !kinds.has("national_id") && "copy of the owner's ID",
      !kinds.has("permit") && "business permit or registration",
      !p?.till_number && "M-Pesa till number",
      (!p?.lat || !p?.lng) && "map location",
      !p?.visit_date && "site visit date",
      !(p?.categories as unknown as string[] | null)?.length && "categories",
    ].filter(Boolean)
    if (missing.length) throw invalid(`Still missing: ${missing.join(", ")}`)
    const updated = await workshops.updateWorkshopProfiles({
      id: p.id, verified_at: new Date(), verified_by,
      trial_ends_at: p.is_anchor ? null : new Date(Date.now() + TRIAL_DAYS * 86_400_000),
      trial_order_limit: p.is_anchor ? null : p.trial_order_limit ?? TRIAL_ORDER_LIMIT,
    })
    return new StepResponse(updated, {
      id: p.id, verified_at: p.verified_at, verified_by: p.verified_by, trial_ends_at: p.trial_ends_at, trial_order_limit: p.trial_order_limit,
    })
  },
  async (previous, { container }) => {
    if (previous) await services(container).workshops.updateWorkshopProfiles(previous)
  }
)

/** The checks every workshop passes before buyers can see it. */
export const verifyWorkshopWorkflow = createWorkflow(
  "verify-workshop",
  function (input: { seller_id: string; verified_by: string }) {
    return new WorkflowResponse(verifyWorkshopStep(input))
  }
)

export type OfferPricingInput = {
  offer_id: string
  seller_id: string
  mode: (typeof PRICING_MODES)[number]
  rate: number
  min_charge: number
  min_width_mm: number | null
  max_width_mm: number | null
  min_height_mm: number | null
  max_height_mm: number | null
  size_class: "S" | "M" | "L" | "XL"
  lead_time_days: number
  material: string | null
  gauge: string | null
  finish: string | null
}

const saveOfferPricingStep = createStep(
  "save-offer-pricing",
  async (input: OfferPricingInput, { container }) => {
    const { pricing } = services(container)
    for (const [min, max, side] of [
      [input.min_width_mm, input.max_width_mm, "width"], [input.min_height_mm, input.max_height_mm, "height"],
    ] as const) {
      if (min !== null && max !== null && min > max) throw invalid(`The smallest ${side} is bigger than the largest`)
    }
    const [existing] = await pricing.listOfferPricings({ offer_id: input.offer_id })
    const rule = existing
      ? await pricing.updateOfferPricings({ id: existing.id, ...input })
      : await pricing.createOfferPricings(input)
    return new StepResponse(rule, { id: rule.id, previous: existing as typeof existing | undefined })
  },
  async (undo, { container }) => {
    if (!undo) return
    const { pricing } = services(container)
    if (!undo.previous) return void (await pricing.deleteOfferPricings([undo.id]))
    const { created_at: _c, updated_at: _u, deleted_at: _d, ...previous } = undo.previous
    await pricing.updateOfferPricings(previous)
  }
)

export const saveOfferPricingWorkflow = createWorkflow("save-offer-pricing", function (input: OfferPricingInput) {
  return new WorkflowResponse(saveOfferPricingStep(input))
})
