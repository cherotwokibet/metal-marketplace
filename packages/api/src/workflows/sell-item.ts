import { createOffersWorkflow } from "@mercurjs/core/workflows"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { invalid, notAllowed, notFound } from "../lib/errors"
import { saveOfferPricingWorkflow, type OfferPricingInput } from "./workshops"

export type SellItemInput = Omit<OfferPricingInput, "offer_id"> & { variant_id: string; member_id: string }

const prepareOfferStep = createStep("prepare-metal-offer", async (input: SellItemInput, { container }) => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: [variant] }, { data: mine }, { data: [seller] }, [profile]] = await Promise.all([
    query.graph({ entity: "variant", fields: ["id", "sku", "product.handle", "product.status"], filters: { id: input.variant_id } }),
    query.graph({ entity: "offer", fields: ["id"], filters: { seller_id: input.seller_id, variant_id: input.variant_id } }),
    query.graph({ entity: "seller", fields: ["handle"], filters: { id: input.seller_id } }),
    container.resolve(Modules.FULFILLMENT).listShippingProfiles({}, { take: 1 }),
  ])
  const v = variant as unknown as { id: string; sku: string | null; product: { handle: string; status: string } | null } | undefined
  if (!v || v.product?.status !== "published") throw notFound("That item isn't in the catalogue")
  if (mine.length) throw notAllowed("You already sell this item")
  if (!profile) throw invalid("The marketplace isn't set up yet. Run the seed.")
  const sku = `${v.sku ?? v.product.handle}-${(seller as { handle: string }).handle}`.toUpperCase()
  return new StepResponse({ sku, shipping_profile_id: profile.id })
})

/** Puts a catalogue item on sale. Nothing is stocked, because everything is made to order. */
export const sellItemWorkflow = createWorkflow("sell-metal-item", function (input: SellItemInput) {
  const prepared = prepareOfferStep(input)
  const offers = createOffersWorkflow.runAsStep({
    input: transform({ input, prepared }, ({ input, prepared }) => ({
      offers: [{
        seller_id: input.seller_id, created_by: input.member_id, sku: prepared.sku, variant_id: input.variant_id,
        shipping_profile_id: prepared.shipping_profile_id, manage_inventory: false,
        inventory_items: [{ sku: prepared.sku, stock_levels: [] }],
        prices: [{ amount: input.rate, currency_code: "kes" }],
      }],
    })) as never,
  })
  const rule = saveOfferPricingWorkflow.runAsStep({
    input: transform({ input, offers }, ({ input: { variant_id: _v, member_id: _m, ...rule }, offers }) => ({
      ...rule, offer_id: (offers as unknown as { id: string }[])[0].id,
    })),
  })
  return new WorkflowResponse(rule)
})
