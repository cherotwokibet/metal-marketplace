import { CallProvider, createCall } from "@acme/panel-kit"
import { getAuthHeaders } from "@mercurjs/admin"
import type { ComponentType } from "react"

declare const __BACKEND_URL__: string
const call = createCall(__BACKEND_URL__, "admin", getAuthHeaders)

/** Gives a page access to our own /admin/metal routes. */
export const withCall = (Page: ComponentType) =>
  function MetalPage() {
    return <CallProvider value={call}><Page /></CallProvider>
  }
