import { Badge, Button, Input, Text } from "@medusajs/ui"
import { useState } from "react"
import {
  Card, Columns, dayTime, Facts, Field, FilePicker, Form, kes, Phone, Photos, Row, Select, Stack, uploadFiles, useAction, useCall, useForm, useMay, whole,
} from "./index"
import { PAID_BY, type OrderDetail } from "./order"

export type SiteKind = "measuring" | "removal" | "installation" | "repair" | "repaint" | "servicing"
export const SITE_NAMES: Record<SiteKind, string> = {
  measuring: "Measuring", removal: "Taking out the old one", installation: "Installation", repair: "Repair", repaint: "Repainting", servicing: "Checking and oiling",
}
export type SiteJob = {
  id: string; order_id: string; kind: SiteKind; with_order: boolean; status: "asked" | "offered" | "agreed" | "done" | "cancelled"; covers: string; price: number | null; files: string[] | null
  site_address: string | null; lat: number | null; lng: number | null; wanted_on: string | null; visit_on: string | null; offer_note: string | null
  done_at: string | null; done_note: string | null; done_photos: string[] | null; cancelled_by: string | null; cancel_reason: string | null; created_at: string
  payment: { amount: number; method: string; mpesa_code: string | null; received_by: string; received_at: string } | null
}
/** A job in a list, with the order it belongs to. */
export type ListedJob = SiteJob & { order: { display_no: number; status: string; buyer_name: string; buyer_phone: string; warranty_until: string | null } }

export const visitDay = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`))
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date())

export const SiteBadge = ({ job: j }: { job: Pick<SiteJob, "status" | "visit_on"> }) => {
  const names: Record<SiteJob["status"], [string, "orange" | "blue" | "green" | "grey"]> = {
    asked: ["Needs a price", "orange"], offered: ["Buyer to answer", "blue"], agreed: j.visit_on ? ["Booked", "green"] : ["Set a day", "orange"],
    done: ["Done", "grey"], cancelled: ["Cancelled", "grey"],
  }
  const [name, color] = names[j.status]
  return <Badge size="2xsmall" color={color}>{name}</Badge>
}
const price = (j: SiteJob) => (j.price === null ? "Not set yet" : j.price ? `${kes(j.price)}${["done", "cancelled"].includes(j.status) ? "" : ", paid after the work"}` : j.with_order ? "Included, nothing extra to pay" : "Free")

/** What the job sheet should say about the work at the buyer's place. */
export const siteTerms = (jobs: SiteJob[]) =>
  jobs.filter((j) => j.status === "agreed" && j.kind !== "measuring").map((j) => `${SITE_NAMES[j.kind]}: ${j.price ? `${kes(j.price)}, paid after the work.` : "included."}`).join(" ")

type Order = Pick<OrderDetail, "status" | "buyer_name"> & { warranty_until: string | null }

/** One piece of work at the buyer's place, with what this person can do next. */
export function SiteJobWork({ job: j, order: o, role }: { job: SiteJob; order: Order; role: "admin" | "vendor" }) {
  const may = useMay()
  const [open, setOpen] = useState<"" | "offer" | "finish" | "stop">("")
  const active = ["asked", "offered", "agreed"].includes(j.status) && o.status !== "placed" && may("metal_orders", "edit")
  const ready = j.kind === "measuring" ? ["confirmed", "preparing"].includes(o.status) : j.kind !== "installation" || o.status === "completed"
  const close = () => setOpen("")
  const covered = j.kind === "repair" && !!o.warranty_until && new Date(o.warranty_until) > new Date()
  return (
    <Stack>
      <Row><Text weight="plus">{SITE_NAMES[j.kind]}</Text><SiteBadge job={j} />{covered && j.status !== "cancelled" && <Badge size="2xsmall" color="purple">Under warranty</Badge>}</Row>
      <Text size="small" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{j.covers}</Text>
      <Photos urls={j.files} />
      <Facts rows={[
        ["Price", price(j)], ["Day", j.visit_on && visitDay(j.visit_on)], ["Buyer asked for", !j.visit_on && j.wanted_on ? visitDay(j.wanted_on) : null], ["Where", j.site_address],
        ["Map", j.lat && j.lng ? <a className="text-ui-fg-interactive" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${j.lat},${j.lng}`}>Open location</a> : null],
        ["Note to the buyer", j.offer_note], ["Paid", j.payment && `${kes(j.payment.amount)}, ${PAID_BY[j.payment.method] ?? j.payment.method}${j.payment.mpesa_code ? ` ${j.payment.mpesa_code}` : ""}, taken by ${j.payment.received_by}`],
        ["Done", j.done_at && dayTime(j.done_at)], ["What was done", j.done_note], ["Cancelled because", j.cancel_reason],
      ]} />
      <Photos urls={j.done_photos} />
      {active && !open && (
        <Row>
          {role === "vendor" && j.status === "agreed" && may("metal_payments", "edit") && ready && <Button size="small" onClick={() => setOpen("finish")}>The work is done</Button>}
          {role === "vendor" && <Button size="small" variant={j.status === "asked" ? "primary" : "secondary"} onClick={() => setOpen("offer")}>{j.status === "asked" ? "Send a price and a day" : j.visit_on ? "Change the day or price" : "Set the day"}</Button>}
          {role === "admin" && j.status === "offered" && <Button size="small" onClick={() => setOpen("offer")}>Record the buyer's yes</Button>}
          <Button size="small" variant="transparent" onClick={() => setOpen("stop")}>{role === "vendor" ? "We can't do this" : "Cancel this work"}</Button>
        </Row>
      )}
      {active && role === "vendor" && j.status === "agreed" && !ready && <Text size="xsmall" className="text-ui-fg-subtle">{j.kind === "measuring" ? "Measuring is for before the item is made." : "You can finish this once the order is handed over with the buyer's code."}</Text>}
      {open === "offer" && (role === "vendor" ? <Offer job={j} covered={covered} onDone={close} /> : <PhoneYes job={j} buyer={o.buyer_name} onDone={close} />)}
      {open === "finish" && <Finish job={j} onDone={close} />}
      {open === "stop" && <Stop job={j} role={role} onDone={close} />}
    </Stack>
  )
}

const Back = ({ onDone }: { onDone: () => void }) => <Button size="small" variant="transparent" type="button" onClick={onDone}>Go back</Button>

function Offer({ job: j, covered, onDone }: { job: SiteJob; covered: boolean; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const f = useForm({ price: j.price?.toString() ?? (covered ? "0" : ""), visit_on: j.visit_on ?? j.wanted_on ?? "", note: j.offer_note ?? "" })
  const amount = whole(f.values.price)
  const same = j.status === "agreed" && amount === j.price
  const charged = covered && !!amount
  return (
    <Form submit={same ? "Save the day" : "Send to the buyer"} busy={act.isPending} extra={<Back onDone={onDone} />} onSubmit={() => act.mutate({
      done: same || amount === 0 ? "Booked. The buyer has been told" : "Sent. The buyer has to say yes",
      run: async () => { await call(`site-jobs/${j.id}/offer`, { price: amount, visit_on: f.values.visit_on || null, note: f.values.note }); onDone() },
    })}>
      {j.status === "agreed" && !same && <Text size="small">The buyer agreed to {j.price ? kes(j.price) : "no extra cost"}. A new price needs a new yes from them.</Text>}
      <Columns>
        <Field label="Price for all of it (KES)" hint={covered ? "0, because the item is under warranty" : "0 if it's free"}><Input {...f.bind("price")} required inputMode="numeric" /></Field>
        <Field label="Day you will come"><Input {...f.bind("visit_on")} required type="date" min={today()} /></Field>
      </Columns>
      <Field label={charged ? "Why the warranty doesn't cover this" : "Note to the buyer (optional)"}><Input {...f.bind("note")} required={charged} maxLength={500} placeholder={charged ? "A car hit the gate" : "We come in the morning. Please have power on site."} /></Field>
    </Form>
  )
}

function PhoneYes({ job: j, buyer, onDone }: { job: SiteJob; buyer: string; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const f = useForm({ note: "" })
  return (
    <Form submit={`They agree to ${kes(j.price ?? 0)}`} busy={act.isPending} extra={<Back onDone={onDone} />} onSubmit={() => act.mutate({
      done: "Answer recorded", run: async () => { await call(`site-jobs/${j.id}/answer`, { answer: "agreed", price: j.price, note: f.values.note }); onDone() },
    })}>
      <Text size="small">Call {buyer}, read out the price and the day, and record what they say.</Text>
      <Field label="How they agreed"><Input {...f.bind("note")} required placeholder="On the phone, 24 December" /></Field>
    </Form>
  )
}

function Stop({ job: j, role, onDone }: { job: SiteJob; role: "admin" | "vendor"; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const f = useForm({ reason: "" })
  return (
    <Form submit="Cancel this work" busy={act.isPending} extra={<Back onDone={onDone} />} onSubmit={() => act.mutate({
      done: "Cancelled",
      run: async () => {
        await (role === "admin" ? call(`site-jobs/${j.id}/answer`, { answer: "cancelled", note: f.values.reason }) : call(`site-jobs/${j.id}/cancel`, { reason: f.values.reason }))
        onDone()
      },
    })}>
      <Field label="Reason" hint="The buyer sees this"><Input {...f.bind("reason")} required maxLength={500} /></Field>
    </Form>
  )
}

function Finish({ job: j, onDone }: { job: SiteJob; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const [files, setFiles] = useState<File[]>([])
  const f = useForm({ note: "", method: "cash", mpesa_code: "", received_by: "" })
  const v = f.values
  return (
    <Form submit={j.price ? `Done, and ${kes(j.price)} received` : "Mark as done"} busy={act.isPending} extra={<Back onDone={onDone} />} onSubmit={() => act.mutate({
      done: "Marked as done. The buyer has been told",
      run: async () => {
        if (!files.length && j.kind !== "measuring") throw new Error("Add a photo of the finished work")
        await call(`site-jobs/${j.id}/finish`, {
          photos: await uploadFiles(call, files), note: v.note,
          payment: j.price ? { method: v.method, mpesa_code: v.method === "mpesa_till" ? v.mpesa_code : null, received_by: v.received_by } : null,
        })
        onDone()
      },
    })}>
      <Columns>
        <FilePicker label={j.kind === "measuring" ? "Photos (optional)" : "Photos of the finished work"} onChange={setFiles} />
        <Field label={j.kind === "measuring" ? "The sizes you measured" : "Note (optional)"}><Input {...f.bind("note")} required={j.kind === "measuring"} maxLength={500} /></Field>
      </Columns>
      {!!j.price && (
        <Columns min={150}>
          <Field label="Paid by"><Select value={v.method} onChange={(method) => f.set({ method })} options={Object.entries(PAID_BY)} /></Field>
          {v.method === "mpesa_till" && <Field label="M-Pesa code"><Input {...f.bind("mpesa_code")} required autoCapitalize="characters" /></Field>}
          <Field label="Who took the money?"><Input {...f.bind("received_by")} required maxLength={80} /></Field>
        </Columns>
      )}
    </Form>
  )
}

/** The work at the buyer's place, on the order's page. */
export function SiteJobsCard({ order: o, role }: { order: OrderDetail; role: "admin" | "vendor" }) {
  if (!o.site_jobs.length) return null
  return (
    <Card title="Installation and other work" note="Done at the buyer's place and paid after the work. It isn't in the order's total.">
      <Stack gap={24}>{o.site_jobs.map((j) => <SiteJobWork key={j.id} job={j} order={o} role={role} />)}</Stack>
    </Card>
  )
}

const GROUPS: [string, string, (j: ListedJob) => boolean][] = [
  ["Needs a price", "The buyer is waiting for a price and a day.", (j) => j.status === "asked"],
  ["Waiting for the buyer", "They have the price and haven't answered.", (j) => j.status === "offered"],
  ["Booked", "In order of the day. Jobs without a day come last.", (j) => j.status === "agreed"],
  ["Finished and cancelled", "The last 50.", (j) => j.status === "done" || j.status === "cancelled"],
]

/** Every job, by what has to happen next. */
export function SiteJobLists({ jobs, role, onOrder }: { jobs: ListedJob[]; role: "admin" | "vendor"; onOrder: (order_id: string) => void }) {
  if (!jobs.length) return <Card title="No work booked yet" note="When a buyer chooses installation or asks for a repair, it shows up here." />
  return (
    <>
      {GROUPS.map(([title, note, belongs]) => {
        const rows = jobs.filter(belongs)
        if (title === "Booked") rows.sort((a, b) => (a.visit_on ?? "9").localeCompare(b.visit_on ?? "9"))
        return rows.length > 0 && (
          <Card key={title} title={`${title} (${rows.length})`} note={note}>
            <Stack gap={24}>
              {rows.map((j) => (
                <Stack key={j.id} gap={8}>
                  <Row spread>
                    <Row><span className="mk-ref">#{j.order.display_no}</span><Text size="small">{j.order.buyer_name}</Text><Phone number={j.order.buyer_phone} /></Row>
                    <Button size="small" variant="transparent" onClick={() => onOrder(j.order_id)}>Open order<span className="sr-only"> {j.order.display_no}</span></Button>
                  </Row>
                  <SiteJobWork job={j} order={{ status: j.order.status as OrderDetail["status"], buyer_name: j.order.buyer_name, warranty_until: j.order.warranty_until }} role={role} />
                </Stack>
              ))}
            </Stack>
          </Card>
        )
      })}
    </>
  )
}
