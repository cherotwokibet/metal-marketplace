import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { needsSample, SAMPLE_PICTURES, withoutCredit } from "./demo-data"

/**
 * Puts our own computer-made pictures on the sample products. The shop serves the files and marks them as samples.
 * A picture that somebody uploaded stays.
 */
export async function addSamplePictures(container: MedusaContainer) {
  const shop = (process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product", fields: ["id", "handle", "description", "thumbnail"], filters: { handle: Object.keys(SAMPLE_PICTURES) },
  })
  const products = (data as unknown as { id: string; handle: string; description: string | null; thumbnail: string | null }[]).flatMap((p) => {
    const url = `${shop}/samples/${SAMPLE_PICTURES[p.handle]}.jpg`
    return p.thumbnail !== url && needsSample(p.thumbnail) ? [{ id: p.id, thumbnail: url, images: [{ url }], description: withoutCredit(p.description) }] : []
  })
  if (products.length) await updateProductsWorkflow(container).run({ input: { products } })
}
