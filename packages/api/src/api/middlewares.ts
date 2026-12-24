import { authenticate, defineMiddlewares, type MedusaNextFunction, type MedusaRequest, type MedusaResponse } from "@medusajs/framework/http"
import { defineMercurPermissions } from "@mercurjs/core/permissions/index"
import type { PermissionMap } from "@mercurjs/types"
import { allows, METAL_PERMISSIONS, needed } from "../lib/access"
import { notAllowed } from "../lib/errors"
import { services } from "../lib/services"

defineMercurPermissions(METAL_PERMISSIONS)

const photos = { sizeLimit: "45mb" }

/** Mercur has already worked out what this person may do. Our own routes check it here, and a route without a rule is refused. */
const checkAccess = (surface: "admin" | "vendor") => (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
  const need = needed(surface, req.method, req.originalUrl)
  const { permissions } = req as unknown as { permissions?: PermissionMap }
  next(need && allows(permissions, need.key, need.right) ? undefined : notAllowed("Your role doesn't cover this. Ask an owner to change it."))
}

/** Taking the last owner away would open the panel to every staff account again. */
const keepOwners = async (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
  const [row] = await services(req.scope).access.listStaffMembers({ user_id: req.params.id })
  next(row?.role === "owner" ? notAllowed("This person is an owner. Give them another role first, then remove them.") : undefined)
}

// /admin and /vendor are already signed in and scoped by Medusa and Mercur.
export default defineMiddlewares({
  routes: [
    { matcher: "/admin/metal/*", middlewares: [checkAccess("admin")] },
    { matcher: "/vendor/metal/*", middlewares: [checkAccess("vendor")] },
    { matcher: "/admin/users/:id", method: ["DELETE"], middlewares: [keepOwners] },
    { matcher: "/store/metal/me/*", middlewares: [authenticate("customer", ["bearer"])] },
    { matcher: "/store/metal/me/uploads", method: ["POST"], bodyParser: photos },
    { matcher: "/vendor/metal/uploads", method: ["POST"], bodyParser: photos },
    { matcher: "/admin/metal/uploads", method: ["POST"], bodyParser: photos },
    // Videos are read as they arrive. See `storeVideo`.
    { matcher: "/store/metal/me/uploads/video", method: ["POST"], bodyParser: false },
    { matcher: "/vendor/metal/uploads/video", method: ["POST"], bodyParser: false },
    { matcher: "/admin/metal/uploads/video", method: ["POST"], bodyParser: false },
    { matcher: "/admin/metal/workshops/:seller_id/documents", method: ["POST"], bodyParser: photos },
  ],
})
