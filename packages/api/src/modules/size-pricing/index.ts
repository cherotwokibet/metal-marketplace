import { Module } from "@medusajs/framework/utils"
import SizePricingService from "./service"

export const SIZE_PRICING_MODULE = "sizePricing"

export default Module(SIZE_PRICING_MODULE, { service: SizePricingService })
