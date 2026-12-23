import { CallProvider, createCall, type May, MayProvider } from "@acme/panel-kit"
import { getAuthHeaders } from "@mercurjs/vendor"
import type { PermissionKey } from "@mercurjs/dashboard-sdk"
import { usePermissions } from "@mercurjs/dashboard-shared"
import type { ComponentType } from "react"

declare const __BACKEND_URL__: string
const call = createCall(__BACKEND_URL__, "vendor", getAuthHeaders)

/** Gives a page access to our own /vendor/metal routes. */
export const withCall = (Page: ComponentType) =>
  function MetalPage() {
    const { can } = usePermissions()
    const may: May = (what, right) => can(what as PermissionKey, right)
    return <CallProvider value={call}><MayProvider value={may}><Page /></MayProvider></CallProvider>
  }
