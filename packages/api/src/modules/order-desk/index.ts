import { Module } from "@medusajs/framework/utils"
import OrderDeskService from "./service"

export const ORDER_DESK_MODULE = "orderDesk"

export default Module(ORDER_DESK_MODULE, { service: OrderDeskService })
