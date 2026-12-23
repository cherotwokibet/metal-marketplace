import { MedusaService } from "@medusajs/framework/utils"
import { WorkshopProfile } from "./models/schema"

class WorkshopVerificationService extends MedusaService({ WorkshopProfile }) {}

export default WorkshopVerificationService
