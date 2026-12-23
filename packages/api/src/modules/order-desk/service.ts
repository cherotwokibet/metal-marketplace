import { MedusaService } from "@medusajs/framework/utils"
import { DeskOrder, DeskEvent, DeliveryZone, Dispute } from "./models/schema"

class OrderDeskService extends MedusaService({ DeskOrder, DeskEvent, DeliveryZone, Dispute }) {}

export default OrderDeskService
