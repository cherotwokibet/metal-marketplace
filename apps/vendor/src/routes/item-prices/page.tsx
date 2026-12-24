import { Card, Columns, Field, Form, kes, Load, MediaForm, Photos, Row, Select, Stack, useAction, useCall, useData, useForm, useMay, whole } from "@acme/panel-kit"
import { Tag } from "@medusajs/icons"
import { Badge, Button, Input, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Item prices and sizes", icon: Tag, group: "catalogue", rank: 3, permissions: ["metal_prices:view"] }
export const handle: RouteHandle = { permissions: "metal_prices:view" }

type Mode = "fixed" | "per_sqft" | "per_metre"
type Offer = {
  offer_id: string; sku: string; title: string; status: string | null; shared_media: string[]
  rule: {
    mode: Mode; rate: number; min_charge: number; min_width_mm: number | null; max_width_mm: number | null; min_height_mm: number | null; max_height_mm: number | null
    size_class: string; lead_time_days: number; material: string | null; gauge: string | null; finish: string | null; media: string[] | null
  } | null
}
type Addable = { variant_id: string; title: string }
const PER: Record<Mode, string> = { fixed: "each", per_sqft: "per sq ft", per_metre: "per metre" }

function Prices() {
  const may = useMay()
  const call = useCall()
  const query = useData<{ offers: Offer[]; addable: Addable[] }>("pricing")
  const [editing, setEditing] = useState("")
  const [picturing, setPicturing] = useState("")
  const [adding, setAdding] = useState("")
  return (
    <Load query={query}>
      {({ offers, addable }) => (
        <Stack>
        <Card title="Item prices and sizes" note="Buyers see these items at the prices you set here.">
          <Stack gap={16}>
            {!offers.length && <Text>You have no items yet.</Text>}
            {offers.map((o) => (
              <Stack key={o.offer_id}>
                <Row spread>
                  <Stack gap={2}>
                    <Row><Text weight="plus">{o.title}</Text>{!o.rule && <Badge size="2xsmall" color="orange">No price, hidden from buyers</Badge>}</Row>
                    <Text size="small" className="text-ui-fg-subtle">{o.rule ? `${kes(o.rule.rate)} ${PER[o.rule.mode]}, ${o.rule.lead_time_days} days` : o.sku}</Text>
                  </Stack>
                  {editing !== o.offer_id && may("metal_prices", "edit") && <Button size="small" variant="secondary" onClick={() => setEditing(o.offer_id)}>{o.rule ? "Edit" : "Set a price"}<span className="sr-only"> {o.title}</span></Button>}
                </Row>
                {o.rule && picturing !== o.offer_id && (
                  <Stack gap={6}>
                    <Photos urls={o.rule.media?.length ? o.rule.media : o.shared_media} />
                    <Text size="small" className="text-ui-fg-subtle">{o.rule.media?.length ? "Your own pictures. Buyers see these first." : "Buyers see the shop's pictures. Add photos and a video of your own work."}</Text>
                    {may("metal_prices", "edit") && <Row><Button size="small" variant="secondary" onClick={() => setPicturing(o.offer_id)}>{o.rule.media?.length ? "Change your pictures" : "Add your pictures"}<span className="sr-only"> of {o.title}</span></Button></Row>}
                  </Stack>
                )}
                {picturing === o.offer_id && <MediaForm media={o.rule?.media ?? []} save={(media) => call(`pricing/${o.offer_id}/media`, { media })} onDone={() => setPicturing("")} />}
                {editing === o.offer_id && <PriceForm rule={o.rule} save={(rule) => call(`pricing/${o.offer_id}`, rule)} onDone={() => setEditing("")} />}
              </Stack>
            ))}
          </Stack>
        </Card>
        {addable.length > 0 && may("metal_prices", "edit") && (
          <Card title="Sell another item" note="Can't find yours in the list? Ask marketplace staff to add it.">
            <Stack>
              <Field label="Item">
                <Select value={adding} onChange={setAdding} options={[["", "Choose an item"], ...addable.map((a): [string, string] => [a.variant_id, a.title])]} />
              </Field>
              {adding && <PriceForm key={adding} rule={null} save={(rule) => call("pricing", { ...rule, variant_id: adding })} onDone={() => setAdding("")} />}
            </Stack>
          </Card>
        )}
        </Stack>
      )}
    </Load>
  )
}

function PriceForm({ rule: r, save, onDone }: { rule: Offer["rule"]; save: (rule: object) => Promise<unknown>; onDone: () => void }) {
  const act = useAction()
  const text = (n?: number | null) => n?.toString() ?? ""
  const f = useForm({
    mode: r?.mode ?? "fixed", rate: text(r?.rate), min_charge: text(r?.min_charge), min_w: text(r?.min_width_mm), max_w: text(r?.max_width_mm),
    min_h: text(r?.min_height_mm), max_h: text(r?.max_height_mm), size: r?.size_class ?? "M", days: text(r?.lead_time_days ?? 3),
    material: r?.material ?? "", gauge: r?.gauge ?? "", finish: r?.finish ?? "",
  })
  const v = f.values
  const mode = v.mode as Mode
  const sized = mode !== "fixed"
  const tall = mode === "per_sqft"
  const across = mode === "per_metre" ? "length" : "width"
  return (
    <Form submit="Save" busy={act.isPending} extra={<Button size="small" variant="transparent" type="button" onClick={onDone}>Cancel</Button>}
      onSubmit={() => act.mutate({
        done: "Price saved",
        run: async () => {
          await save({
            mode, rate: whole(v.rate), min_charge: sized ? whole(v.min_charge) ?? 0 : 0,
            min_width_mm: sized ? whole(v.min_w) : null, max_width_mm: sized ? whole(v.max_w) : null, min_height_mm: tall ? whole(v.min_h) : null, max_height_mm: tall ? whole(v.max_h) : null,
            size_class: v.size, lead_time_days: whole(v.days), material: v.material, gauge: v.gauge, finish: v.finish,
          })
          onDone()
        },
      })}>
      <Columns>
        <Field label="Priced by"><Select value={mode} onChange={(m) => f.set({ mode: m as Mode })} options={[["fixed", "One fixed price"], ["per_sqft", "Square foot"], ["per_metre", "Metre"]]} /></Field>
        <Field label={`Price ${PER[mode]} (KES)`}><Input {...f.bind("rate")} required inputMode="numeric" /></Field>
        {sized && <Field label="Smallest charge (KES)"><Input {...f.bind("min_charge")} inputMode="numeric" /></Field>}
        <Field label="Days to make" hint="0 if it's in stock"><Input {...f.bind("days")} required inputMode="numeric" /></Field>
      </Columns>
      {sized && (
        <Columns min={150}>
          <Field label={`Smallest ${across} (mm)`}><Input {...f.bind("min_w")} inputMode="numeric" /></Field><Field label={`Largest ${across} (mm)`}><Input {...f.bind("max_w")} inputMode="numeric" /></Field>
          {tall && <><Field label="Smallest height (mm)"><Input {...f.bind("min_h")} inputMode="numeric" /></Field><Field label="Largest height (mm)"><Input {...f.bind("max_h")} inputMode="numeric" /></Field></>}
        </Columns>
      )}
      <Columns>
        <Field label="Material"><Input {...f.bind("material")} /></Field><Field label="Section or gauge"><Input {...f.bind("gauge")} /></Field><Field label="Finish"><Input {...f.bind("finish")} /></Field>
        <Field label="Size to transport"><Select value={v.size} onChange={(size) => f.set({ size })} options={[["S", "Small, fits a boda"], ["M", "Medium, fits a tuk-tuk"], ["L", "Large, needs a pickup"], ["XL", "Extra large, needs a truck"]]} /></Field>
      </Columns>
    </Form>
  )
}

export default withCall(Prices)
