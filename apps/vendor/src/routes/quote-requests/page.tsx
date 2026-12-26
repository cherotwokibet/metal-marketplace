import { Card, Columns, day, dayTime, Facts, Field, Form, kes, Load, mapFact, Phone, Photos, Row, Select, SITE_NAMES, type SiteKind, Stack, useAction, useCall, useData, useForm, useMay, whole } from "@acme/panel-kit"
import { DocumentText } from "@medusajs/icons"
import { Button, IconButton, Input, StatusBadge, Text, Textarea } from "@medusajs/ui"
import { XMark } from "@medusajs/icons"
import type { RouteConfig, RouteHandle } from "@mercurjs/dashboard-sdk"
import { useState } from "react"
import { Link } from "react-router-dom"
import { withCall } from "../../lib/metal"

export const config: RouteConfig = { label: "Quote requests", icon: DocumentText, group: "work", rank: 2, permissions: ["metal_quotes:view"] }
export const handle: RouteHandle = { permissions: "metal_quotes:view" }

type Line = { kind: string; label: string; amount: number }
type Request = {
  id: string; item_type: string; description: string; category: string; width_mm: number | null; height_mm: number | null; quantity: number
  material: string; gauge: string | null; finish: string | null; photos: string[] | null; site_address: string; lat: number | null; lng: number | null; needed_by: string | null; site_work: SiteKind[] | null
  status: "open" | "accepted" | "cancelled"; created_at: string; won: boolean; buyer_name: string; buyer_phone: string | null; order_id: string | null
  quote: {
    total: number; lines: Line[]; deposit_percent: number; lead_time_days: number; warranty_days: number; size_class: string; includes_delivery: boolean
    valid_until: string; notes: string | null; status: string
  } | null
  messages: { id: string; sender: "buyer" | "workshop"; body: string; created_at: string }[]
}
const KINDS: [string, string][] = [["material", "Material"], ["labour", "Labour"], ["finishing", "Finishing"], ["transport", "Transport"], ["installation", "Installation"], ["removal", "Taking out the old one"], ["other", "Other"]]

const state = (r: Request): [string, "green" | "grey" | "orange" | "blue"] =>
  r.won ? ["You won this job", "green"] : r.status === "accepted" ? ["Went to another workshop", "grey"] : r.status === "cancelled" ? ["Cancelled", "grey"] : r.quote ? ["Quote sent", "blue"] : ["Needs your price", "orange"]

function Requests() {
  const query = useData<{ requests: Request[] }>("quote-requests")
  return (
    <Load query={query}>
      {({ requests }) => (
        <Stack>
          {!requests.length && <Card title="Quote requests" note="When a buyer asks for the kind of work you do, it shows up here. Set your kinds of work in Workshop details." />}
          {requests.map((r) => <RequestCard key={r.id} request={r} />)}
        </Stack>
      )}
    </Load>
  )
}

function RequestCard({ request: r }: { request: Request }) {
  const may = useMay()
  const call = useCall()
  const act = useAction()
  const [quoting, setQuoting] = useState(false)
  const f = useForm({ body: "" })
  const [label, color] = state(r)
  return (
    <Card title={r.item_type} note={`From ${r.buyer_name}, ${dayTime(r.created_at)}`} action={<StatusBadge color={color}>{label}</StatusBadge>}>
      <Stack gap={16}>
        <Text style={{ whiteSpace: "pre-line" }}>{r.description}</Text>
        <Facts rows={[
          ["Size", r.width_mm && `${r.width_mm}${r.height_mm ? ` × ${r.height_mm}` : ""} mm`], ["Quantity", r.quantity],
          ["Material", [r.material, r.gauge].filter(Boolean).join(", ")], ["Finish", r.finish], ["Also price", r.site_work?.map((k) => SITE_NAMES[k]).join(", ")], ["Where", r.site_address], ["Map", mapFact(r)],
          ["Needed by", r.needed_by && day(r.needed_by)], ["Phone", r.buyer_phone && <Phone number={r.buyer_phone} />],
          ["Order", r.order_id && <Link className="text-ui-fg-interactive" to={`/metal-orders/${r.order_id}`}>Open the order</Link>],
        ]} />
        <Photos urls={r.photos} />
        {r.quote && !quoting && (
          <Facts rows={[["Your price", kes(r.quote.total)], ["Deposit", `${r.quote.deposit_percent}%`], ["Time", `${r.quote.lead_time_days} days`], ["Valid until", day(r.quote.valid_until)]]} />
        )}
        {r.status === "open" && may("metal_quotes", "manage") && (quoting ? <QuoteForm request={r} onDone={() => setQuoting(false)} /> : <Row><Button size="small" onClick={() => setQuoting(true)}>{r.quote ? "Change your quote" : "Send a quote"}</Button></Row>)}
        {r.messages.length > 0 && (
          <Stack gap={4}>{r.messages.map((m) => <Text key={m.id} size="small"><strong>{m.sender === "workshop" ? "You" : r.buyer_name}:</strong> {m.body}</Text>)}</Stack>
        )}
        {(r.status === "open" || r.won) && may("metal_quotes", "edit") && (
          <Form submit="Send message" busy={act.isPending} onSubmit={() => act.mutate({ done: "Message sent", run: async () => { await call(`quote-requests/${r.id}/messages`, { body: f.values.body }); f.reset() } })}>
            <Field label="Message the buyer"><Input {...f.bind("body")} required placeholder="Ask about sizes, or arrange a visit" /></Field>
          </Form>
        )}
      </Stack>
    </Card>
  )
}

function QuoteForm({ request: r, onDone }: { request: Request; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const q = r.quote
  const [lines, setLines] = useState<{ kind: string; label: string; amount: string }[]>(
    q?.lines.map((l) => ({ ...l, amount: String(l.amount) })) ?? [{ kind: "material", label: "Steel and materials", amount: "" }, { kind: "labour", label: "Labour", amount: "" },
      ...(r.site_work ?? []).map((kind) => ({ kind: kind as string, label: SITE_NAMES[kind], amount: "" }))]
  )
  const f = useForm({
    deposit: String(q?.deposit_percent ?? 50), days: String(q?.lead_time_days ?? ""), warranty: String(q?.warranty_days ?? 30), valid: "7",
    size: q?.size_class ?? "L", delivery: q?.includes_delivery ? "yes" : "no", notes: q?.notes ?? "",
  })
  const v = f.values
  const edit = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)))
  const total = lines.reduce((n, l) => n + (whole(l.amount) || 0), 0)
  return (
    <Form submit={`Send quote of ${kes(total)}`} busy={act.isPending} extra={<Button size="small" variant="transparent" type="button" onClick={onDone}>Cancel</Button>}
      onSubmit={() => act.mutate({
        done: "Quote sent to the buyer",
        run: async () => {
          await call(`quote-requests/${r.id}/quote`, {
            lines: lines.map((l) => ({ ...l, amount: whole(l.amount) })), deposit_percent: whole(v.deposit), lead_time_days: whole(v.days), warranty_days: whole(v.warranty),
            size_class: v.size, includes_delivery: v.delivery === "yes", valid_days: whole(v.valid), notes: v.notes,
          })
          onDone()
        },
      })}>
      {lines.map((l, i) => (
        <div key={i} style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <div style={{ flex: 1 }}>
            <Columns min={140}>
              <Field label="Kind"><Select value={l.kind} onChange={(kind) => edit(i, { kind })} options={KINDS} /></Field>
              <Field label="What it covers"><Input value={l.label} required onChange={(e) => edit(i, { label: e.target.value })} /></Field>
              <Field label="Amount (KES)"><Input value={l.amount} required inputMode="numeric" onChange={(e) => edit(i, { amount: e.target.value })} /></Field>
            </Columns>
          </div>
          <IconButton type="button" variant="transparent" aria-label={`Remove ${l.label || "line"}`} disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, n) => n !== i))}><XMark /></IconButton>
        </div>
      ))}
      <Row><Button size="small" variant="secondary" type="button" onClick={() => setLines([...lines, { kind: "other", label: "", amount: "" }])}>Add a line</Button></Row>
      <Columns>
        <Field label="Deposit (%)"><Input {...f.bind("deposit")} required inputMode="numeric" /></Field>
        <Field label="Days to finish"><Input {...f.bind("days")} required inputMode="numeric" /></Field>
        <Field label="Warranty (days)"><Input {...f.bind("warranty")} required inputMode="numeric" /></Field>
        <Field label="Price holds for (days)"><Input {...f.bind("valid")} required inputMode="numeric" /></Field>
        <Field label="Size to transport"><Select value={v.size} onChange={(size) => f.set({ size })} options={SIZES} /></Field>
        <Field label="Price includes delivery"><Select value={v.delivery} onChange={(delivery) => f.set({ delivery })} options={[["no", "No"], ["yes", "Yes"]]} /></Field>
      </Columns>
      <Field label="Notes for the buyer (optional)"><Textarea {...f.bind("notes")} /></Field>
    </Form>
  )
}

const SIZES: [string, string][] = [["S", "Small, fits a boda"], ["M", "Medium, fits a tuk-tuk"], ["L", "Large, needs a pickup"], ["XL", "Extra large, needs a truck"]]

export default withCall(Requests)
