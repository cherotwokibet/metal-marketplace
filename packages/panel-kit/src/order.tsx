import { Badge, Button, Input, Text } from "@medusajs/ui"
import { type ReactNode, useState } from "react"
import {
  Card, Columns, dayTime, type Dispute, Facts, Field, FilePicker, Form, kes, OrderStatus, Phone, Photos, Row, Select, Stack, STATUS,
  type Status, uploadFiles, useAction, useCall, useForm, useMay, whole,
} from "./index"

import { type SiteJob, SiteJobsCard } from "./site"
import { type Agreement, AgreementBadge, type JobSheet, JobSheetCard, Messages, type OrderMessage, startBlocked } from "./job"

export type OrderRow = {
  order_id: string; display_no: number; status: Status; kind: "catalogue" | "custom"; method: "pickup" | "delivery" | "courier"
  buyer_name: string; buyer_phone: string; total: number; paid: number; due: number; delivery_fee: number; delivery_fee_pending: boolean
  deposit_required: number; code_locked: boolean; next: Status[]; created_at: string; buyer_refusals?: number
  workshop: { name: string } | null; agreement: Agreement; waiting_since: string | null
}
type ItemFacts = { material?: string | null; gauge?: string | null; finish?: string | null; pieces?: number; design_note?: string; design_files?: string[] }
export type OrderDetail = OrderRow & {
  code: string | null; site_address: string | null; zone_name: string | null; buyer_note: string | null; cancel_reason: string | null
  lat: number | null; lng: number | null; rider_name: string | null; rider_phone: string | null; proof_photo_url: string | null
  items: { id: string; title: string; subtitle: string | null; quantity: number; unit_price: number; metadata: ItemFacts | null }[]
  site_jobs: SiteJob[]; warranty_until: string | null
  job_sheets: JobSheet[]; messages: OrderMessage[]
  events: { to_status: Status; actor: string; note: string | null; created_at: string }[]
  payments: { id: string; amount: number; method: string; mpesa_code: string | null; received_by: string; received_at: string; voided_at: string | null }[]
  milestones: { id: string; name: string; amount: number; done_at: string | null; photos: string[] | null; note: string | null }[]
  disputes: Dispute[]
}

const METHOD = { pickup: "Pickup", delivery: "Delivery", courier: "Courier" }
export const PAID_BY: Record<string, string> = { cash: "Cash", mpesa_till: "M-Pesa till", counter: "At the counter" }

const owing = (o: OrderRow) => (o.status === "cancelled" && o.paid ? `, give back ${kes(o.paid)}` : o.due <= 0 || o.status === "cancelled" ? "" : o.paid ? `, ${kes(o.due)} unpaid` : ", unpaid")

export function OrderTable({ orders, onOpen, empty }: { orders: OrderRow[]; onOpen: (id: string) => void; empty: string }) {
  if (!orders.length) return <Text>{empty}</Text>
  return (
    <ul className="divide-y">
      {orders.map((o) => (
        <li key={o.order_id} className="py-3">
          <Row spread>
            <div style={{ display: "flex", gap: 14, alignItems: "center", minWidth: 0 }}>
            <span className="mk-ref">#{o.display_no}</span>
            <Stack gap={2}>
              <Row>
                <Text weight="plus">{o.buyer_name}</Text><OrderStatus status={o.status} />
                {o.kind === "custom" && <Badge size="2xsmall">Custom job</Badge>}
                <AgreementBadge order={o} />
                {o.waiting_since && <Badge size="2xsmall" color="orange">Reply to the buyer</Badge>}
                {!!o.buyer_refusals && <Badge size="2xsmall" color="red">{o.buyer_refusals} missed before</Badge>}
              </Row>
              <Text size="small" className="text-ui-fg-subtle">
                {[o.workshop?.name, METHOD[o.method], dayTime(o.created_at)].filter(Boolean).join(", ")}
              </Text>
            </Stack>
            </div>
            <Row>
              <Text className="tabular-nums"><strong>{kes(o.total)}</strong><span className="text-ui-fg-subtle">{owing(o)}</span></Text>
              <Button size="small" variant="secondary" onClick={() => onOpen(o.order_id)}>Open<span className="sr-only"> order {o.display_no}</span></Button>
            </Row>
          </Row>
        </li>
      ))}
    </ul>
  )
}

const ACTION: Record<Status, string> = {
  placed: "", confirmed: "Buyer said yes, confirm", preparing: "Start making it", ready_for_pickup: "Mark ready for pickup",
  out_for_delivery: "Send out for delivery", completed: "Hand over with the buyer's code", cancelled: "Cancel order", delivery_failed: "Delivery failed",
}

/** Everything done to one order. Staff see more: the code, confirming, cancelling and voiding. */
export function OrderWork({ order: o, role, children }: { order: OrderDetail; role: "admin" | "vendor"; children?: ReactNode }) {
  const may = useMay()
  const blocked = startBlocked(o)
  const moves = o.next.filter((s) => !(s === "preparing" && blocked) && (role === "admin" || (s !== "confirmed" && s !== "cancelled")))
  const finished = o.status === "completed" || o.status === "cancelled"
  const depositLeft = o.deposit_required - o.paid
  return (
    <Stack>
      <Card title={`Order #${o.display_no}`} action={<OrderStatus status={o.status} />}>
        <Columns min={260}>
          <div style={{ alignSelf: "start" }}>
            <Facts rows={[
              ["Buyer", o.buyer_name], ["Phone", o.buyer_phone && <Phone number={o.buyer_phone} />], ["Workshop", role === "admin" ? o.workshop?.name : null],
              ["Getting it by", METHOD[o.method]], ["Area", o.zone_name], ["Address", o.site_address],
              ["Map", o.lat && o.lng ? <a className="text-ui-fg-interactive" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}`}>Open location</a> : null],
              ["Buyer's note", o.buyer_note], ["Rider", o.rider_name && <>{o.rider_name} {o.rider_phone && <Phone number={o.rider_phone} />}</>],
              ["Code", o.code && role === "admin" ? <strong>{o.code}</strong> : null], ["Cancelled because", o.cancel_reason],
            ]} />
          </div>
          <div style={{ alignSelf: "start" }}>
            <Stack gap={8}>
              {o.items.map((i) => (
                <div key={i.id}>
                  <Row spread><Text size="small" weight="plus">{i.quantity} × {i.title}{i.subtitle && `, ${i.subtitle}`}</Text><Text size="small">{kes(i.unit_price * i.quantity)}</Text></Row>
                  <Text size="xsmall" className="text-ui-fg-subtle">{[i.metadata?.material, i.metadata?.gauge, i.metadata?.finish].filter(Boolean).join(", ")}</Text>
                  {(i.metadata?.design_note || i.metadata?.design_files) && (
                    <Stack gap={6}>
                      <Text size="small" weight="plus">What the buyer wants</Text>
                      {i.metadata.design_note && <Text size="small" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{i.metadata.design_note}</Text>}
                      <Photos urls={i.metadata.design_files} />
                    </Stack>
                  )}
                </div>
              ))}
              {o.method !== "pickup" && <Row spread><Text size="small">Delivery</Text><Text size="small">{o.delivery_fee_pending ? "Not set yet" : kes(o.delivery_fee)}</Text></Row>}
              <Row spread><Text weight="plus">Total</Text><Text weight="plus">{kes(o.total)}</Text></Row>
              <Row spread><Text size="small">Paid</Text><Text size="small">{kes(o.paid)}</Text></Row>
              <Row spread><Text weight="plus">Still to pay</Text><Text weight="plus">{kes(o.due)}</Text></Row>
            </Stack>
          </div>
        </Columns>
      </Card>

      {!finished && (
        <Card title="Next step" note={blocked ?? (o.status === "confirmed" && depositLeft > 0 ? `Record the deposit of ${kes(depositLeft)} below before work starts.` : undefined)}>
          {!may("metal_orders", "edit") ? <Text>Your role can look at orders but not move them on.</Text> : moves.length ? <Moves order={o} moves={moves} role={role} /> : <Text>{blocked ? "You can start once that is done." : "Marketplace staff handle the next step."}</Text>}
        </Card>
      )}
      {o.status === "cancelled" && o.paid > 0 && (
        <Card title={`Give ${kes(o.paid)} back to the buyer`} note={role === "admin"
          ? "This order was cancelled after money was paid. Once the buyer has it back, someone who manages payments presses Remove beside the payment and writes how it was returned."
          : "This order was cancelled after money was paid. Agree with marketplace staff how the buyer gets it back."} />
      )}
      {children}
      <JobSheetCard order={o} role={role} />
      <SiteJobsCard order={o} role={role} />
      <Messages order={o} role={role} />
      {role === "vendor" && may("metal_orders", "edit") && o.milestones.length > 0 && <Milestones order={o} />}
      <Payments order={o} role={role} open={may("metal_payments", "edit") && !finished && o.status !== "placed" && o.due > 0} />
      {(role === "admin" || !may("metal_orders", "edit")) && o.milestones.length > 0 && (
        <Card title="Progress">
          <Stack>{o.milestones.map((m) => <Stack key={m.id} gap={4}><Text size="small">{m.name}: {m.done_at ? `done ${dayTime(m.done_at)}` : "not yet"}{m.note && `. ${m.note}`}</Text><Photos urls={m.photos} /></Stack>)}</Stack>
        </Card>
      )}
      <Card title="History">
        <Stack gap={6}>
          {o.events.map((e, i) => <Text key={i} size="small">{dayTime(e.created_at)}: {e.to_status === "placed" ? "Placed" : STATUS[e.to_status].name}, by {e.actor === "admin" ? "staff" : `the ${e.actor}`}{e.note && `. ${e.note}`}</Text>)}
          {o.proof_photo_url && <Photos urls={[o.proof_photo_url]} />}
        </Stack>
      </Card>
    </Stack>
  )
}

function Moves({ order: o, moves, role }: { order: OrderDetail; moves: Status[]; role: "admin" | "vendor" }) {
  const call = useCall()
  const act = useAction()
  const [to, setTo] = useState<Status | null>(null)
  const [proof, setProof] = useState<File[]>([])
  const f = useForm({ note: "", code: "", rider_name: "", rider_phone: "", fee: o.delivery_fee_pending ? "" : String(o.delivery_fee), deposit: String(o.deposit_required) })

  const move = (target: Status) => act.mutate({
    done: STATUS[target].name,
    run: async () => {
      const v = f.values
      const [photo] = target === "completed" ? await uploadFiles(call, proof) : []
      await call(`orders/${o.order_id}/move`, {
        to: target, ...(v.note.trim() && { note: v.note }), ...(photo && { proof_photo_url: photo }),
        ...(target === "completed" && { code: v.code.trim() }),
        ...(target === "out_for_delivery" && { rider_name: v.rider_name, rider_phone: v.rider_phone }),
        ...(target === "confirmed" && { ...(o.method !== "pickup" && { delivery_fee: whole(v.fee) ?? undefined }), deposit_required: whole(v.deposit) ?? 0 }),
      })
      setTo(null)
      f.reset()
    },
  })
  const back = <Button size="small" variant="transparent" type="button" onClick={() => setTo(null)}>Go back</Button>

  if (!to) {
    return (
      <Stack>
        {o.status === "placed" && <Text>Call {o.buyer_name} on <Phone number={o.buyer_phone} />. Read back each size, the address and the total{o.site_jobs.length > 0 && ", and the work at their place with its price,"} before you confirm.</Text>}
        <Row>
          {moves.map((s) => (
            <Button key={s} size="small" variant={s === "cancelled" ? "danger" : s === "delivery_failed" ? "secondary" : "primary"} isLoading={act.isPending}
              onClick={() => (s === "preparing" || s === "ready_for_pickup" ? move(s) : setTo(s))}>{ACTION[s]}</Button>
          ))}
          {role === "admin" && o.code_locked && (
            <Button size="small" variant="secondary" onClick={() => act.mutate({ done: "New code sent to the buyer", run: () => call(`orders/${o.order_id}/new-code`, {}) })}>Send the buyer a new code</Button>
          )}
        </Row>
      </Stack>
    )
  }
  return (
    <Form submit={ACTION[to]} busy={act.isPending} onSubmit={() => move(to)} extra={back}>
      {to === "confirmed" && (
        <Columns>
          {o.method !== "pickup" && <Field label="Delivery fee (KES)" hint="Agree this with the buyer"><Input {...f.bind("fee")} required inputMode="numeric" /></Field>}
          <Field label="Deposit before work starts (KES)" hint="Leave 0 for none"><Input {...f.bind("deposit")} inputMode="numeric" /></Field>
        </Columns>
      )}
      {to === "out_for_delivery" && (
        <Columns>
          <Field label={o.method === "courier" ? "Courier company" : "Rider's name"}><Input {...f.bind("rider_name")} required /></Field>
          <Field label={o.method === "courier" ? "Courier's phone or parcel number" : "Rider's phone"}><Input {...f.bind("rider_phone")} required /></Field>
        </Columns>
      )}
      {to === "completed" && (
        <Columns>
          <Field label="6-digit code" hint="Ask the buyer for it once they have the item"><Input {...f.bind("code")} required inputMode="numeric" maxLength={6} autoComplete="off" /></Field>
          <FilePicker label="Photo of the item delivered (optional)" onChange={setProof} />
        </Columns>
      )}
      <Field label={to === "cancelled" || to === "delivery_failed" ? "Reason" : "Note (optional)"} hint={to === "cancelled" ? "The buyer sees this" : undefined}>
        <Input {...f.bind("note")} required={to === "cancelled" || to === "delivery_failed"} />
      </Field>
    </Form>
  )
}

function Payments({ order: o, role, open }: { order: OrderDetail; role: "admin" | "vendor"; open: boolean }) {
  const call = useCall()
  const act = useAction()
  const may = useMay()
  const [voiding, setVoiding] = useState("")
  const depositLeft = o.deposit_required - o.paid
  const f = useForm({ amount: "", method: o.method === "pickup" ? "counter" : "cash", mpesa_code: "", received_by: "", reason: "" })
  if (!open && !o.payments.length) return null
  return (
    <Card title="Payments">
      <Stack gap={16}>
        {o.payments.map((p) => (
          <Stack key={p.id} gap={6}>
            <Row spread>
              <Text size="small" style={p.voided_at ? { textDecoration: "line-through" } : undefined}>
                {kes(p.amount)}, {PAID_BY[p.method] ?? p.method}{p.mpesa_code && ` ${p.mpesa_code}`}, taken by {p.received_by}, {dayTime(p.received_at)}
              </Text>
              {role === "admin" && may("metal_payments", "manage") && !p.voided_at && voiding !== p.id && <Button size="small" variant="transparent" onClick={() => setVoiding(p.id)}>Remove</Button>}
              {p.voided_at && <Badge size="2xsmall">Removed</Badge>}
            </Row>
            {voiding === p.id && (
              <Form submit="Remove this payment" busy={act.isPending} extra={<Button size="small" variant="transparent" type="button" onClick={() => setVoiding("")}>Go back</Button>}
                onSubmit={() => act.mutate({ done: "Payment removed", run: async () => { await call(`payments/${p.id}/void`, { reason: f.values.reason }); setVoiding(""); f.reset() } })}>
                <Field label="Why is it wrong?"><Input {...f.bind("reason")} required /></Field>
              </Form>
            )}
          </Stack>
        ))}
        {open && (
          <Form submit="Record payment" busy={act.isPending} onSubmit={() => act.mutate({
            done: "Payment recorded",
            run: async () => {
              const v = f.values
              await call(`orders/${o.order_id}/payments`, { amount: whole(v.amount), method: v.method, received_by: v.received_by, mpesa_code: v.method === "mpesa_till" ? v.mpesa_code : null })
              f.reset()
            },
          })}>
            <Columns min={150}>
              <Field label="Amount (KES)" hint={depositLeft > 0 ? `Deposit left: ${kes(depositLeft)}` : `Balance: ${kes(o.due)}`}><Input {...f.bind("amount")} required inputMode="numeric" /></Field>
              <Field label="Paid by"><Select value={f.values.method} onChange={(method) => f.set({ method })} options={Object.entries(PAID_BY)} /></Field>
              {f.values.method === "mpesa_till" && <Field label="M-Pesa code"><Input {...f.bind("mpesa_code")} required autoCapitalize="characters" /></Field>}
              <Field label="Who took the money?"><Input {...f.bind("received_by")} required /></Field>
            </Columns>
          </Form>
        )}
      </Stack>
    </Card>
  )
}

function Milestones({ order: o }: { order: OrderDetail }) {
  const call = useCall()
  const act = useAction()
  const [files, setFiles] = useState<File[]>([])
  const f = useForm({ note: "" })
  const current = o.milestones.find((m) => !m.done_at)
  return (
    <Card title="Progress for the buyer" note="The buyer gets a message each time you finish a step.">
      <Stack gap={16}>
        {o.milestones.map((m) => (
          <Stack key={m.id} gap={6}>
            <Text size="small" weight="plus">{m.name}{m.amount > 0 && `, ${kes(m.amount)}`}: {m.done_at ? `done ${dayTime(m.done_at)}` : "not yet"}</Text>
            {m.note && <Text size="small">{m.note}</Text>}
            <Photos urls={m.photos} />
            {m.id === current?.id && o.status === "preparing" && (
              <Form submit={`Finish "${m.name}"`} busy={act.isPending} onSubmit={() => act.mutate({
                done: "Sent to the buyer",
                run: async () => { await call(`milestones/${m.id}`, { photos: await uploadFiles(call, files), note: f.values.note }); setFiles([]); f.reset() },
              })}>
                <Columns><FilePicker label="Photos" onChange={setFiles} /><Field label="Note (optional)"><Input {...f.bind("note")} /></Field></Columns>
              </Form>
            )}
          </Stack>
        ))}
      </Stack>
    </Card>
  )
}
