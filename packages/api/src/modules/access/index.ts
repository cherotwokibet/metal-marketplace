import { Module } from "@medusajs/framework/utils"
import { PERMISSIONS_MODULE } from "@mercurjs/types"
import AccessService from "./service"

/** Mercur looks for a module with this exact name and asks it what each signed-in person may do. */
export const ACCESS_MODULE = PERMISSIONS_MODULE

export default Module(ACCESS_MODULE, { service: AccessService })
