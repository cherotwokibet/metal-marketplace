import { MedusaService } from "@medusajs/framework/utils"
import { OfferPricing } from "./models/schema"

class SizePricingService extends MedusaService({ OfferPricing }) {}

export default SizePricingService
