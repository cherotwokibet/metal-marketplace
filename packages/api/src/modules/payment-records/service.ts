import { MedusaService } from "@medusajs/framework/utils"
import { PaymentRecord, CommissionEntry } from "./models/schema"

class PaymentRecordsService extends MedusaService({ PaymentRecord, CommissionEntry }) {}

export default PaymentRecordsService
