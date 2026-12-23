import { MedusaService } from "@medusajs/framework/utils"
import { PhoneCode, Buyer } from "./models/schema"

class PhoneAuthService extends MedusaService({ PhoneCode, Buyer }) {}

export default PhoneAuthService
