import { Module } from "@medusajs/framework/utils"
import WorkshopVerificationService from "./service"

export const WORKSHOP_MODULE = "workshopVerification"

export default Module(WORKSHOP_MODULE, { service: WorkshopVerificationService })
