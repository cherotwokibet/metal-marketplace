import { Module } from "@medusajs/framework/utils"
import SiteWorkService from "./service"

export const SITE_WORK_MODULE = "siteWork"

export default Module(SITE_WORK_MODULE, { service: SiteWorkService })
