import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { assertTrialLimits, priceBasket, type BasketLine } from "../lib/basket"
import { invalid, notAllowed } from "../lib/errors"
import { services } from "../lib/services"
import { createDeskOrdersWorkflow, type Fulfilment } from "./create-desk-orders"

export type PlaceOrdersInput = {
  key: string
  customer_id: string
  buyer_name: string
  fulfilment: Fulfilment
  lines: BasketLine[]
}

const priceDraftsStep = createStep("price-order-drafts", async (input: PlaceOrdersInput, { container }) => {
  const [buyer] = await services(container).phones.listBuyers({ customer_id: input.customer_id })
  if (!buyer) throw notAllowed("Sign in with your phone number first")
  if (buyer.is_blocked) throw notAllowed("This number can't place orders. Call the shop for help.")
  if (input.fulfilment.method !== "pickup" && !input.fulfilment.site_address) throw invalid("Enter the delivery address")

  const drafts = await priceBasket(container, {
    lines: input.lines, method: input.fulfilment.method, zone_id: input.fulfilment.zone_id,
  })
  if (drafts.some((d) => d.jobs?.length) && !input.fulfilment.site_address) throw invalid("Enter the address where the work will be done")
  await assertTrialLimits(container, drafts)
  return new StepResponse({ drafts, phone: buyer.phone })
})

export const placeOrdersWorkflow = createWorkflow("place-metal-orders", function (input: PlaceOrdersInput) {
  const priced = priceDraftsStep(input)
  const orders = createDeskOrdersWorkflow.runAsStep({
    input: transform({ input, priced }, ({ input, priced }) => ({
      key: input.key, customer_id: input.customer_id, buyer_name: input.buyer_name, buyer_phone: priced.phone,
      fulfilment: input.fulfilment, drafts: priced.drafts,
    })),
  })
  return new WorkflowResponse(orders)
})
