import { Module } from "@medusajs/framework/utils"
import PaymentRecordsService from "./service"

export const PAYMENT_RECORDS_MODULE = "paymentRecords"

export default Module(PAYMENT_RECORDS_MODULE, { service: PaymentRecordsService })
