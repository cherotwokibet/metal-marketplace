import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { invalid, notFound } from "../lib/errors"
import { isVideo, productMedia } from "../lib/media"
import { fileBaseUrl } from "../lib/schemas"
import { services } from "../lib/services"

const checkMediaStep = createStep("check-item-media", async ({ product_id, media }: { product_id: string; media: string[] }, { container }) => {
  const { data: [product] } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product", fields: ["id", "images.url", "images.rank", "metadata"], filters: { id: product_id },
  })
  if (!product) throw notFound("Item not found")
  const there = productMedia(product as never)
  if (media.some((u) => !there.includes(u) && !u.startsWith(`${fileBaseUrl()}/`))) throw invalid("Upload the picture first")
  const pictures = media.filter((u) => !isVideo(u))
  return new StepResponse({
    id: product_id, thumbnail: pictures[0] ?? null, images: pictures.map((url) => ({ url })),
    metadata: { ...(product.metadata as object | null), videos: media.filter(isVideo) },
  })
})

/** The pictures and videos every workshop's version of an item starts with. The first picture is the one on the card. */
export const saveProductMediaWorkflow = createWorkflow("save-product-media", function (input: { product_id: string; media: string[] }) {
  const product = checkMediaStep(input)
  updateProductsWorkflow.runAsStep({ input: transform({ product }, ({ product }) => ({ products: [product] })) as never })
  return new WorkflowResponse(product)
})

const saveOfferMediaStep = createStep(
  "save-offer-media",
  async ({ offer_id, seller_id, media }: { offer_id: string; seller_id: string; media: string[] }, { container }) => {
    const { pricing } = services(container)
    const [rule] = await pricing.listOfferPricings({ offer_id, seller_id })
    if (!rule) throw notFound("Set a price for this item first")
    await pricing.updateOfferPricings({ id: rule.id, media: media as never })
    return new StepResponse({ media }, { id: rule.id, media: rule.media })
  },
  async (previous, { container }) => {
    if (previous) await services(container).pricing.updateOfferPricings(previous as never)
  }
)

/** A workshop's own pictures and videos of an item it sells. */
export const saveOfferMediaWorkflow = createWorkflow("save-offer-media", function (input: { offer_id: string; seller_id: string; media: string[] }) {
  return new WorkflowResponse(saveOfferMediaStep(input))
})
