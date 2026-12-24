import { type ListedJob, Load, SiteJobLists, Stack, useData } from "@acme/panel-kit"
import { Tools } from "@medusajs/icons"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Installation and repairs", icon: Tools, group: "work", rank: 4, permissions: ["metal_orders:view"] }
export const handle: RouteHandle = { permissions: "metal_orders:view" }

function SiteWork() {
  const go = useNavigate()
  const query = useData<{ jobs: ListedJob[] }>("site-jobs")
  return <Load query={query}>{({ jobs }) => <Stack><SiteJobLists jobs={jobs} role="admin" onOrder={(id) => go(`/metal-orders/${id}`)} /></Stack>}</Load>
}

export default withCall(SiteWork)
