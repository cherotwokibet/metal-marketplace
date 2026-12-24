import { Card, Columns, Field, Form, kes, type ListedJob, Load, Row, Select, SITE_NAMES, SiteJobLists, type SiteKind, Stack, useAction, useCall, useData, useForm, useMay, whole } from "@acme/panel-kit"
import { Tools } from "@medusajs/icons"
import { Badge, Button, Input, Text } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Installation and repairs", icon: Tools, group: "work", rank: 3, permissions: ["metal_orders:view"] }
export const handle: RouteHandle = { permissions: "metal_orders:view" }

type Service = { kind: SiteKind; is_active: boolean; note: string | null; rate_s: number | null; rate_m: number | null; rate_l: number | null; rate_xl: number | null }
const SIZES = [["rate_s", "Small"], ["rate_m", "Medium"], ["rate_l", "Large"], ["rate_xl", "Extra large"]] as const
/** Repairs aren't here, because every workshop looks after its own work. */
const OFFERS: { kind: SiteKind; about: string; rates: "size" | "visit" | "later" }[] = [
  { kind: "installation", about: "You fix the item in place. Buyers choose it when they order.", rates: "size" },
  { kind: "removal", about: "You take out what is there now.", rates: "size" },
  { kind: "measuring", about: "You visit and measure before you make the item. The buyer agrees to the job sheet after that.", rates: "visit" },
  { kind: "repaint", about: "For items you sold before. You name the price when a buyer asks.", rates: "later" },
  { kind: "servicing", about: "Hinges, locks and rollers. You name the price when a buyer asks.", rates: "later" },
]

function SiteWork() {
  const go = useNavigate()
  const may = useMay()
  const jobs = useData<{ jobs: ListedJob[] }>("site-jobs")
  return (
    <Stack>
      <Load query={jobs}>{(d) => <SiteJobLists jobs={d.jobs} role="vendor" onOrder={(id) => go(`/metal-orders/${id}`)} />}</Load>
      {may("metal_prices") && <Offers />}
    </Stack>
  )
}

function Offers() {
  const may = useMay()
  const query = useData<{ services: Service[] }>("site-services")
  const [editing, setEditing] = useState("")
  return (
    <Load query={query}>
      {({ services }) => (
        <Card title="What you offer at the buyer's place" note="Buyers see these beside your items. They pay you after the work is done.">
          <Stack gap={20}>
            {OFFERS.map((o) => {
              const s = services.find((x) => x.kind === o.kind)
              const set = s && o.rates === "size" ? SIZES.map(([k, name]) => `${name} ${s[k] === null ? "after a look" : kes(s[k])}`).join(", ") : s && o.rates === "visit" ? (s.rate_s === null ? "Price after a look" : `${kes(s.rate_s)} a visit`) : null
              return (
                <Stack key={o.kind} gap={8}>
                  <Row spread>
                    <Row><Text weight="plus">{SITE_NAMES[o.kind]}</Text><Badge size="2xsmall" color={s?.is_active ? "green" : "grey"}>{s?.is_active ? "On offer" : "Not offered"}</Badge></Row>
                    {editing !== o.kind && may("metal_prices", "edit") && <Button size="small" variant="secondary" onClick={() => setEditing(o.kind)}>{s?.is_active ? "Change" : "Offer this"}<span className="sr-only">: {SITE_NAMES[o.kind]}</span></Button>}
                  </Row>
                  {editing === o.kind ? <OfferForm offer={o} service={s} onDone={() => setEditing("")} /> : (
                    <Text size="small" className="text-ui-fg-subtle">{s?.is_active ? [set, s.note].filter(Boolean).join(". ") || o.about : o.about}</Text>
                  )}
                </Stack>
              )
            })}
          </Stack>
        </Card>
      )}
    </Load>
  )
}

function OfferForm({ offer: o, service: s, onDone }: { offer: (typeof OFFERS)[number]; service?: Service; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const text = (n?: number | null) => n?.toString() ?? ""
  const f = useForm({ on: "yes", rate_s: text(s?.rate_s), rate_m: text(s?.rate_m), rate_l: text(s?.rate_l), rate_xl: text(s?.rate_xl), note: s?.note ?? "" })
  const v = f.values
  return (
    <Form submit="Save" busy={act.isPending} extra={<Button size="small" variant="transparent" type="button" onClick={onDone}>Cancel</Button>} onSubmit={() => act.mutate({
      done: v.on === "yes" ? "Buyers can choose this now" : "Taken off",
      run: async () => {
        await call("site-services", {
          kind: o.kind, is_active: v.on === "yes", note: v.note,
          ...(o.rates !== "later" && { rate_s: whole(v.rate_s) }), ...(o.rates === "size" && { rate_m: whole(v.rate_m), rate_l: whole(v.rate_l), rate_xl: whole(v.rate_xl) }),
        })
        onDone()
      },
    })}>
      <Text size="small">{o.about}</Text>
      {o.rates === "size" && (
        <>
          <Columns min={140}>{SIZES.map(([k, name]) => <Field key={k} label={`${name}, each (KES)`}><Input {...f.bind(k)} inputMode="numeric" /></Field>)}</Columns>
          <Text size="xsmall" className="text-ui-fg-subtle">The size is the "Size to transport" you set for each item. Leave a price empty to name it after you've seen the place, and put 0 if it's free.</Text>
        </>
      )}
      {o.rates === "visit" && <Field label="Price of a visit (KES)" hint="Leave it empty to name it later"><Input {...f.bind("rate_s")} inputMode="numeric" /></Field>}
      <Columns>
        <Field label="What it covers, and what it doesn't (optional)"><Input {...f.bind("note")} maxLength={300} placeholder="Fixing and touch-up paint. Mason's work isn't included." /></Field>
        {s?.is_active && <Field label="Offer this"><Select value={v.on} onChange={(on) => f.set({ on })} options={[["yes", "Yes"], ["no", "No, take it off"]]} /></Field>}
      </Columns>
    </Form>
  )
}

export default withCall(SiteWork)
