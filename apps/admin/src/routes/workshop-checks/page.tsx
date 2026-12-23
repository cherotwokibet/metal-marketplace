import { Card, day, Load, Row, Stack, useData, useMay } from "@acme/panel-kit"
import { BuildingStorefront } from "@medusajs/icons"
import { Badge, Button, StatusBadge, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"
import type { WorkshopRow } from "../../lib/workshop"

export const config: RouteConfig = { label: "Workshop checks", icon: BuildingStorefront, group: "workshops", rank: 2, permissions: ["metal_workshops:view"] }
export const handle: RouteHandle = { permissions: "metal_workshops:view" }

function Workshops() {
  const may = useMay()
  const navigate = useNavigate()
  const query = useData<{ workshops: WorkshopRow[] }>("workshops")
  return (
    <Load query={query}>
      {({ workshops }) => (
        <Card title="Workshop checks" note="A workshop can sell only after you check its documents, visit it and verify it here.">
          {workshops.length ? (
            <ul className="divide-y">
              {[...workshops].sort((a, b) => Number(!!a.profile?.verified_at) - Number(!!b.profile?.verified_at)).map((w) => (
                <li key={w.id} className="py-3">
                  <Row spread>
                    <Stack gap={2}>
                      <Row>
                        <Text weight="plus">{w.name}</Text>
                        <StatusBadge color={w.profile?.verified_at ? "green" : "orange"}>{w.profile?.verified_at ? "Verified" : "Not verified"}</StatusBadge>
                        {w.profile?.is_anchor && <Badge size="2xsmall">Own shop</Badge>}
                        {w.status !== "open" && <Badge size="2xsmall">{w.status.replace(/_/g, " ")}</Badge>}
                      </Row>
                      <Text size="small" className="text-ui-fg-subtle">
                        Joined {day(w.created_at)}{w.rating && `, ★ ${w.rating.average} from ${w.rating.count}`}
                      </Text>
                    </Stack>
                    {may("metal_workshops", "manage") && <Button size="small" variant="secondary" onClick={() => navigate(`/workshop-checks/${w.id}`)}>Open<span className="sr-only"> {w.name}</span></Button>}
                  </Row>
                </li>
              ))}
            </ul>
          ) : <Text>No workshops have joined yet. Invite one from Stores.</Text>}
        </Card>
      )}
    </Load>
  )
}

export default withCall(Workshops)
