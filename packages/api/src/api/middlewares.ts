import { authenticate, defineMiddlewares } from "@medusajs/framework/http"

const photos = { sizeLimit: "45mb" }

// /admin and /vendor are already signed in and scoped by Medusa and Mercur.
export default defineMiddlewares({
  routes: [
    { matcher: "/store/metal/me/*", middlewares: [authenticate("customer", ["bearer"])] },
    { matcher: "/store/metal/me/uploads", method: ["POST"], bodyParser: photos },
    { matcher: "/vendor/metal/uploads", method: ["POST"], bodyParser: photos },
    { matcher: "/admin/metal/uploads", method: ["POST"], bodyParser: photos },
    { matcher: "/admin/metal/workshops/:seller_id/documents", method: ["POST"], bodyParser: photos },
  ],
})
