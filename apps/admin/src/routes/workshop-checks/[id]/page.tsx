import { Card, Columns, day, Field, FilePicker, Form, Load, Photos, PlacePin, readFile, spotOf, Row, Select, Stack, useAction, useCall, useData, useForm, whole } from "@acme/panel-kit"
import { Button, Input, Text, Textarea, toast } from "@medusajs/ui"
import { useState } from "react"
import type { RouteHandle } from "@mercurjs/dashboard-sdk"
import { useParams } from "react-router-dom"
import { getAuthHeaders } from "@mercurjs/admin"
import { withCall } from "../../../lib/metal"
import type { WorkshopRow } from "../../../lib/workshop"

declare const __BACKEND_URL__: string
const KINDS: [string, string][] = [["national_id", "National ID"], ["permit", "Business permit"], ["kra_certificate", "KRA certificate"], ["other", "Other"]]
const percent = (bps: number) => String(bps / 100)

export const handle: RouteHandle = { permissions: "metal_workshops:manage" }

function Workshop() {
  const { id } = useParams()
  const query = useData<{ workshops: WorkshopRow[] }>("workshops")
  return (
    <Load query={query}>
      {({ workshops }) => {
        const w = workshops.find((x) => x.id === id)
        return w ? <Checks key={w.id} workshop={w} /> : <Card title="Workshop not found" />
      }}
    </Load>
  )
}

function Checks({ workshop: w }: { workshop: WorkshopRow }) {
  const call = useCall()
  const act = useAction()
  const p = w.profile
  const [kind, setKind] = useState("national_id")
  const [files, setFiles] = useState<File[]>([])
  const f = useForm({
    owner_name: p?.owner_name ?? "", owner_id_number: p?.owner_id_number ?? "", kra_pin: p?.kra_pin ?? "", vat: p?.is_vat_registered ? "yes" : "no",
    phone: p?.phone ?? "", till_number: p?.till_number ?? "", address: p?.address ?? "", opening_hours: p?.opening_hours ?? "",
    categories: (p?.categories ?? []).join(", "), visit_date: p?.visit_date?.slice(0, 10) ?? "", visit_note: p?.visit_note ?? "",
    trial_order_limit: p?.trial_order_limit?.toString() ?? "", catalogue: percent(p?.commission_catalogue_bps ?? 1000), custom: percent(p?.commission_custom_bps ?? 700),
    anchor: p?.is_anchor ? "yes" : "no",
  })
  const [spot, setSpot] = useState(spotOf(p))
  const v = f.values
  const orNull = (text: string) => text.trim() || null
  const save = () => act.mutate({
    done: "Details saved",
    run: () => call(`workshops/${w.id}`, {
      owner_name: orNull(v.owner_name), owner_id_number: orNull(v.owner_id_number), kra_pin: orNull(v.kra_pin), is_vat_registered: v.vat === "yes",
      phone: orNull(v.phone), till_number: orNull(v.till_number), address: orNull(v.address), lat: spot?.lat ?? null, lng: spot?.lng ?? null, opening_hours: orNull(v.opening_hours),
      categories: v.categories.split(",").map((c) => c.trim().toLowerCase().replace(/\s+/g, "-")).filter(Boolean),
      visit_date: orNull(v.visit_date), visit_note: orNull(v.visit_note), trial_order_limit: whole(v.trial_order_limit), is_anchor: v.anchor === "yes",
      commission_catalogue_bps: Math.round(Number(v.catalogue) * 100), commission_custom_bps: Math.round(Number(v.custom) * 100),
    }),
  })

  // Identity documents need the staff sign-in, so they can't be plain links.
  async function openDocument(index: number) {
    const res = await fetch(`${__BACKEND_URL__.replace(/\/$/, "")}/admin/metal/workshops/${w.id}/documents/${index}`, { headers: await getAuthHeaders() })
    if (!res.ok) return void toast.error("That document couldn't be opened")
    const url = URL.createObjectURL(await res.blob())
    window.open(url, "_blank", "noopener")
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <Stack>
      <Card title={w.name} note={p?.verified_at ? `Verified ${day(p.verified_at)}${p.trial_ends_at ? `. Trial until ${day(p.trial_ends_at)}` : ""}` : "Save the details, add the documents and visit the workshop, then verify it."}
        action={!p?.verified_at && <Button size="small" isLoading={act.isPending} onClick={() => act.mutate({ done: `${w.name} can sell now`, run: () => call(`workshops/${w.id}/verify`, {}) })}>Verify this workshop</Button>} />
      <Card title="Documents" note="Stored encrypted. Only staff can open them.">
        <Stack>
          {p?.documents?.map((d, i) => (
            <Row key={i} spread><Text size="small">{KINDS.find(([k]) => k === d.kind)?.[1] ?? d.kind}: {d.name}</Text><Button size="small" variant="secondary" onClick={() => void openDocument(i)}>Open<span className="sr-only"> {d.name}</span></Button></Row>
          ))}
          {p ? (
            <Form submit="Add documents" busy={act.isPending} onSubmit={() => act.mutate({
              done: "Documents added",
              run: async () => {
                if (!files.length) throw new Error("Choose a file first")
                await call(`workshops/${w.id}/documents`, { kind, files: await Promise.all(files.map(readFile)) })
                setFiles([])
              },
            })}>
              <Columns><Field label="Kind of document"><Select value={kind} onChange={setKind} options={KINDS} /></Field><FilePicker label="Photo or PDF" accept="image/*,application/pdf" onChange={setFiles} /></Columns>
            </Form>
          ) : <Text>Save the details below first.</Text>}
        </Stack>
      </Card>
      <Card title="Details">
        <Form submit="Save details" busy={act.isPending} onSubmit={save}>
          <Columns min={220}>
            <Field label="Owner's name"><Input {...f.bind("owner_name")} /></Field>
            <Field label="National ID number"><Input {...f.bind("owner_id_number")} inputMode="numeric" /></Field>
            <Field label="KRA PIN"><Input {...f.bind("kra_pin")} placeholder="A123456789B" /></Field>
            <Field label="VAT registered"><Select value={v.vat} onChange={(vat) => f.set({ vat })} options={[["no", "No"], ["yes", "Yes"]]} /></Field>
            <Field label="Phone for alerts"><Input {...f.bind("phone")} type="tel" /></Field>
            <Field label="M-Pesa till"><Input {...f.bind("till_number")} inputMode="numeric" /></Field>
            <Stack gap={8}><Field label="Address"><Input {...f.bind("address")} /></Field><PlacePin value={spot} onChange={setSpot} hint="Needed before you can verify them. Set it while you are there." /></Stack>
            <Field label="Opening hours"><Input {...f.bind("opening_hours")} /></Field>
            <Field label="Date visited"><Input {...f.bind("visit_date")} type="date" /></Field>
            <Field label="Largest order during trial (KES)" hint="Empty means no limit"><Input {...f.bind("trial_order_limit")} inputMode="numeric" /></Field>
            <Field label="Commission on shop items (%)"><Input {...f.bind("catalogue")} inputMode="decimal" required /></Field>
            <Field label="Commission on custom jobs (%)"><Input {...f.bind("custom")} inputMode="decimal" required /></Field>
            <Field label="Our own shop" hint="Pays no commission"><Select value={v.anchor} onChange={(anchor) => f.set({ anchor })} options={[["no", "No"], ["yes", "Yes"]]} /></Field>
          </Columns>
          <Field label="Quotes on" hint="Category handles with commas, for example: windows, gates, grills"><Input {...f.bind("categories")} /></Field>
          <Field label="Notes from the visit"><Textarea {...f.bind("visit_note")} /></Field>
        </Form>
      </Card>
      {!!p?.work_photos?.length && <Card title="Photos of their work"><Photos urls={p.work_photos} /></Card>}
    </Stack>
  )
}

export default withCall(Workshop)
