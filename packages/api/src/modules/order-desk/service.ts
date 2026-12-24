import { MedusaService } from "@medusajs/framework/utils"
import { DeskOrder, DeskEvent, DeliveryZone, Dispute, JobSheet, OrderMessage, VideoUpload } from "./models/schema"

class OrderDeskService extends MedusaService({
  DeskOrder, DeskEvent, DeliveryZone, Dispute, JobSheet, OrderMessage, VideoUpload,
}) {}

export default OrderDeskService
