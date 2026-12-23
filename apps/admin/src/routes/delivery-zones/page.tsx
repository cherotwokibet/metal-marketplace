import { Card, Columns, Field, Form, kes, Load, Row, Select, Stack, useAction, useCall, useData, useForm, useMay, whole } from "@acme/panel-kit"
import { MapPin } from "@medusajs/icons"
import { Badge, Button, Input, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Delivery areas", icon: MapPin, group: "catalogue", rank: 4, permissions: ["metal_zones:view"] }
export const handle: RouteHandle = { permissions: "metal_zones:view" }

type Zone = {
  id: string; name: string; areas: string | null; kind: string; is_active: boolean
  rate_s: number | null; rate_m: number | null; rate_l: number | null; rate_xl: number | null
}
const fee = (n: number | null) => (n === null ? "set on the call" : kes(n))

function Zones() {
  const may = useMay()
  const query = useData<{ zones: Zone[] }>("zones")
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <Load query={query}>
      {({ zones }) => (
        <Card title="Delivery areas" note="Leave a fee empty when it has to be agreed on the confirmation call."
          action={may("metal_zones", "edit") && <Button size="small" variant="secondary" onClick={() => setEditing("new")}>Add an area</Button>}>
          <Stack gap={16}>
            {editing === "new" && <ZoneForm onDone={() => setEditing(null)} />}
            {zones.map((z) => editing === z.id ? <ZoneForm key={z.id} zone={z} onDone={() => setEditing(null)} /> : (
              <Row key={z.id} spread>
                <Stack gap={2}>
                  <Row><Text weight="plus">{z.name}</Text><Badge size="2xsmall">{z.kind === "courier" ? "Courier" : "Our riders"}</Badge>{!z.is_active && <Badge size="2xsmall" color="red">Off</Badge>}</Row>
                  <Text size="small" className="text-ui-fg-subtle">{z.areas}</Text>
                  <Text size="small">Small {fee(z.rate_s)}, medium {fee(z.rate_m)}, large {fee(z.rate_l)}, extra large {fee(z.rate_xl)}</Text>
                </Stack>
                {may("metal_zones", "edit") && <Button size="small" variant="secondary" onClick={() => setEditing(z.id)}>Edit<span className="sr-only"> {z.name}</span></Button>}
              </Row>
            ))}
          </Stack>
        </Card>
      )}
    </Load>
  )
}

function ZoneForm({ zone, onDone }: { zone?: Zone; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const text = (n?: number | null) => n?.toString() ?? ""
  const f = useForm({
    name: zone?.name ?? "", areas: zone?.areas ?? "", kind: zone?.kind ?? "delivery", active: zone && !zone.is_active ? "no" : "yes",
    rate_s: text(zone?.rate_s), rate_m: text(zone?.rate_m), rate_l: text(zone?.rate_l), rate_xl: text(zone?.rate_xl),
  })
  const v = f.values
  return (
    <Form submit="Save area" busy={act.isPending} extra={<Button size="small" variant="transparent" type="button" onClick={onDone}>Cancel</Button>}
      onSubmit={() => act.mutate({
        done: "Area saved",
        run: async () => {
          await call("zones", {
            id: zone?.id, name: v.name, areas: v.areas, kind: v.kind, is_active: v.active === "yes",
            rate_s: whole(v.rate_s), rate_m: whole(v.rate_m), rate_l: whole(v.rate_l), rate_xl: whole(v.rate_xl),
          })
          onDone()
        },
      })}>
      <Columns>
        <Field label="Name"><Input {...f.bind("name")} required /></Field>
        <Field label="Delivered by"><Select value={v.kind} onChange={(kind) => f.set({ kind })} options={[["delivery", "Our riders"], ["courier", "Courier"]]} /></Field>
        <Field label="Buyers can choose it"><Select value={v.active} onChange={(active) => f.set({ active })} options={[["yes", "Yes"], ["no", "No"]]} /></Field>
      </Columns>
      <Field label="Places it covers"><Input {...f.bind("areas")} /></Field>
      <Columns min={130}>
        {([["rate_s", "Small (KES)"], ["rate_m", "Medium (KES)"], ["rate_l", "Large (KES)"], ["rate_xl", "Extra large (KES)"]] as const).map(([name, label]) => (
          <Field key={name} label={label}><Input {...f.bind(name)} inputMode="numeric" /></Field>
        ))}
      </Columns>
    </Form>
  )
}

export default withCall(Zones)
