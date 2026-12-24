import { MedusaService } from "@medusajs/framework/utils"
import { SiteJob, SiteService } from "./models/schema"

class SiteWorkService extends MedusaService({ SiteService, SiteJob }) {}

export default SiteWorkService
