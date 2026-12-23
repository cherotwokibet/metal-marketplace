import { MedusaService } from "@medusajs/framework/utils"
import { QuoteRequest, QuoteInvite, Quote, Milestone, QuoteMessage } from "./models/schema"

class QuotesService extends MedusaService({ QuoteRequest, QuoteInvite, Quote, Milestone, QuoteMessage }) {}

export default QuotesService
