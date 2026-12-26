import { Card, Columns, day, Facts, Field, FilePicker, Form, kes, Load, Photos, PlacePin, spotOf, Stack, uploadFiles, useAction, useCall, useData, useForm } from "@acme/panel-kit"
import { BuildingStorefront } from "@medusajs/icons"
import { Input } from "@medusajs/ui"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Workshop details", icon: BuildingStorefront, group: "catalogue", rank: 4, permissions: ["metal_profile:view"] }
export const handle: RouteHandle = { permissions: "metal_profile:view" }

type Profile = {
  phone: string | null; till_number: string | null; address: string | null; lat: number | null; lng: number | null; opening_hours: string | null; categories: string[] | null; work_photos: string[] | null
  verified_at: string | null; trial_ends_at: string | null; trial_order_limit: number | null; commission_catalogue_bps: number; commission_custom_bps: number
}
type Data = { profile: Profile | null; commission: { id: string; amount: number; status: "due" | "invoiced" | "paid" }[] }

function Details() {
  const query = useData<Data>("profile")
  return <Load query={query}>{(data) => <DetailsForm {...data} />}</Load>
}

function DetailsForm({ profile: p, commission }: Data) {
  const call = useCall()
  const act = useAction()
  const [files, setFiles] = useState<File[]>([])
  const f = useForm({ phone: p?.phone ?? "", till: p?.till_number ?? "", address: p?.address ?? "", hours: p?.opening_hours ?? "", categories: (p?.categories ?? []).join(", ") })
  const [spot, setSpot] = useState(spotOf(p))
  const v = f.values
  const owed = (status: string) => commission.filter((c) => c.status === status).reduce((n, c) => n + c.amount, 0)
  const inTrial = p?.trial_ends_at && new Date(p.trial_ends_at) > new Date()
  return (
    <Stack>
      <Card title="Your account" note={p?.verified_at ? `Verified ${day(p.verified_at)}` : "Not verified yet. Marketplace staff will visit you and check your documents."}>
        <Facts rows={[
          ["Trial", inTrial && `Until ${day(p.trial_ends_at!)}${p.trial_order_limit ? `, orders up to ${kes(p.trial_order_limit)}` : ""}`],
          ["Commission", p && `${p.commission_catalogue_bps / 100}% on shop items, ${p.commission_custom_bps / 100}% on custom jobs`],
          ["Not invoiced yet", kes(owed("due"))], ["Invoiced, please pay", kes(owed("invoiced"))], ["Paid", kes(owed("paid"))],
        ]} />
      </Card>
      <Card title="Details buyers see">
        <Form submit="Save" busy={act.isPending} onSubmit={() => act.mutate({
          done: "Details saved",
          run: async () => {
            await call("profile", {
              phone: v.phone.trim() || null, till_number: v.till.trim() || null, address: v.address, lat: spot?.lat ?? null, lng: spot?.lng ?? null, opening_hours: v.hours,
              categories: v.categories.split(",").map((c) => c.trim().toLowerCase().replace(/\s+/g, "-")).filter(Boolean),
              ...(files.length && { work_photos: [...(p?.work_photos ?? []), ...(await uploadFiles(call, files))] }),
            })
            setFiles([])
          },
        })}>
          <Columns min={220}>
            <Field label="Phone" hint="We send your alerts here"><Input {...f.bind("phone")} type="tel" /></Field>
            <Field label="M-Pesa till"><Input {...f.bind("till")} inputMode="numeric" /></Field>
            <Stack gap={8}><Field label="Address"><Input {...f.bind("address")} /></Field><PlacePin value={spot} onChange={setSpot} hint="Buyers and riders use it to find you" /></Stack>
            <Field label="Opening hours"><Input {...f.bind("hours")} placeholder="Mon to Sat, 8 am to 6 pm" /></Field>
          </Columns>
          <Field label="Kinds of work you do" hint="With commas: windows, doors, gates, grills, curtain-rods, railings, accessories, structures"><Input {...f.bind("categories")} /></Field>
          <Photos urls={p?.work_photos} />
          <FilePicker label="Add photos of your work" onChange={setFiles} />
        </Form>
      </Card>
    </Stack>
  )
}

export default withCall(Details)
