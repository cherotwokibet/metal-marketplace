import type { MedusaContainer } from "@medusajs/framework/types"
import { ACCESS_MODULE } from "../modules/access"
import type AccessService from "../modules/access/service"
import { ALERTS_MODULE } from "../modules/alerts"
import type AlertsService from "../modules/alerts/service"
import { ORDER_DESK_MODULE } from "../modules/order-desk"
import type OrderDeskService from "../modules/order-desk/service"
import { PAYMENT_RECORDS_MODULE } from "../modules/payment-records"
import type PaymentRecordsService from "../modules/payment-records/service"
import { PHONE_AUTH_MODULE } from "../modules/phone-auth"
import type PhoneAuthService from "../modules/phone-auth/service"
import { QUOTES_MODULE } from "../modules/quotes"
import type QuotesService from "../modules/quotes/service"
import { SITE_WORK_MODULE } from "../modules/site-work"
import type SiteWorkService from "../modules/site-work/service"
import { SIZE_PRICING_MODULE } from "../modules/size-pricing"
import type SizePricingService from "../modules/size-pricing/service"
import { WORKSHOP_MODULE } from "../modules/workshop-verification"
import type WorkshopVerificationService from "../modules/workshop-verification/service"

export const services = (c: MedusaContainer) => ({
  get access() { return c.resolve<AccessService>(ACCESS_MODULE) },
  get desk() { return c.resolve<OrderDeskService>(ORDER_DESK_MODULE) },
  get quotes() { return c.resolve<QuotesService>(QUOTES_MODULE) },
  get payments() { return c.resolve<PaymentRecordsService>(PAYMENT_RECORDS_MODULE) },
  get pricing() { return c.resolve<SizePricingService>(SIZE_PRICING_MODULE) },
  get site() { return c.resolve<SiteWorkService>(SITE_WORK_MODULE) },
  get phones() { return c.resolve<PhoneAuthService>(PHONE_AUTH_MODULE) },
  get workshops() { return c.resolve<WorkshopVerificationService>(WORKSHOP_MODULE) },
  get alerts() { return c.resolve<AlertsService>(ALERTS_MODULE) },
})
