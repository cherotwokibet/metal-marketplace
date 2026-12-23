import { Module } from "@medusajs/framework/utils"
import QuotesService from "./service"

export const QUOTES_MODULE = "quotes"

export default Module(QUOTES_MODULE, { service: QuotesService })
