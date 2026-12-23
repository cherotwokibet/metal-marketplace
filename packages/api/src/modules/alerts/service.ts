import { MedusaService } from "@medusajs/framework/utils"
import { AlertLog } from "./models/schema"

class AlertsService extends MedusaService({ AlertLog }) {}

export default AlertsService
