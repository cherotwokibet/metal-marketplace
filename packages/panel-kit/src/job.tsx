import { Badge, Button, Input, Text, Textarea } from "@medusajs/ui"
import { useState } from "react"
import {
  Card, Columns, day, dayTime, Facts, Field, FilePicker, Form, kes, Photos, PickPhotos, Row, Select, Stack, uploadFiles, useAction, useCall, useForm, useMay, whole,
} from "./index"
import type { OrderDetail, OrderRow } from "./order"
import { siteTerms } from "./site"

export type Agreement = "none" | "to_write" | "waiting" | "changes" | "agreed"
export type JobSheet = {
  id: string; version: number; work: string; materials: string; finish: string; extras: string | null; ready_by: string; files: string[] | null
  price_change: number; price_reason: string | null; total: number; deposit_required: number; status: "sent" | "changes" | "agreed" | "replaced"
  answer_note: string | null; answered_by: "buyer" | "admin" | null; answered_at: string | null; created_at: string
}
export type OrderMessage = { id: string; sender: "buyer" | "workshop" | "admin"; body: string; files: string[] | null; created_at: string }

const STATE: Record<Exclude<Agreement, "none">, { name: string; color: "orange" | "blue" | "red" | "green" }> = {
  to_write: { name: "Job sheet to write", color: "orange" },
  waiting: { name: "Buyer to agree", color: "blue" },
  changes: { name: "Buyer wants changes", color: "red" },
  agreed: { name: "Job agreed", color: "green" },
}
const canStart = (a: Agreement) => a === "none" || a === "agreed"
const sheetsAllowed = (o: Pick<OrderRow, "status">) => o.status === "confirmed" || o.status === "preparing"
/** Why work can't start yet, or null when it can. */
export const startBlocked = (o: OrderRow) => (o.status !== "confirmed" || canStart(o.agreement) ? null : o.agreement === "to_write"
  ? "Send the buyer a job sheet first. Work starts once they agree to it." : o.agreement === "waiting"
    ? "Waiting for the buyer to agree to the job sheet." : "The buyer wants changes. Send a new job sheet.")

export const AgreementBadge = ({ order: o }: { order: Pick<OrderRow, "status" | "agreement"> }) =>
  o.agreement !== "none" && sheetsAllowed(o) && !(o.status === "preparing" && o.agreement === "agreed")
    ? <Badge size="2xsmall" color={STATE[o.agreement].color}>{STATE[o.agreement].name}</Badge> : null

const Terms = ({ sheet: s }: { sheet: JobSheet }) => (
  <Stack>
    <Facts rows={[
      ["What we make", <span key="w" style={{ whiteSpace: "pre-line" }}>{s.work}</span>], ["Materials", s.materials], ["Finish", s.finish], ["Also agreed", s.extras], ["Ready by", day(s.ready_by)],
      ["Price change", s.price_change ? `${s.price_change > 0 ? "+" : "−"} ${kes(Math.abs(s.price_change))}, ${s.price_reason}` : null],
      ["Deposit", s.deposit_required ? kes(s.deposit_required) : "None"], ["Total", <strong key="t">{kes(s.total)}</strong>],
    ]} />
    <Photos urls={s.files} />
  </Stack>
)

/** The design, materials, price and date in writing. The workshop sends it and the buyer agrees, or staff answer for a buyer on the phone. */
export function JobSheetCard({ order: o, role }: { order: OrderDetail; role: "admin" | "vendor" }) {
  const may = useMay()
  const [writing, setWriting] = useState(false)
  const latest = o.job_sheets.find((s) => s.status !== "replaced")
  const standing = o.job_sheets.find((s) => s.status === "agreed")
  const write = role === "vendor" && sheetsAllowed(o) && may("metal_orders", "edit")
  const open = write && (writing || (o.status === "confirmed" && (o.agreement === "to_write" || o.agreement === "changes")))
  if (!latest && !write && o.agreement === "none") return null
  return (
    <Card title="Job sheet" action={o.agreement !== "none" && <Badge size="2xsmall" color={STATE[o.agreement].color}>{STATE[o.agreement].name}</Badge>}
      note={role === "vendor" ? "Write down what you will make, by when and for how much. The buyer agrees to it before you start." : "The workshop writes it and the buyer agrees to it before work starts."}>
      <Stack gap={16}>
        {latest ? (
          <>
            <Text size="small" className="text-ui-fg-subtle">
              Version {latest.version}, sent {dayTime(latest.created_at)}.{latest.answered_at && ` ${latest.status === "agreed" ? "Agreed" : "Changes asked for"} ${latest.answered_by === "admin" ? "by phone, recorded by staff," : "by the buyer"} ${dayTime(latest.answered_at)}.`}
            </Text>
            {latest.answer_note && <Text size="small" weight="plus">{latest.answered_by === "admin" ? "Staff note" : "The buyer says"}: {latest.answer_note}</Text>}
            {!open && <Terms sheet={latest} />}
            {standing && standing.id !== latest.id && <Stack gap={6}><Text size="small" weight="plus">Agreed before. This stands until the buyer agrees to the new one.</Text><Terms sheet={standing} /></Stack>}
          </>
        ) : !open && <Text size="small">{role === "admin" ? o.status === "placed" ? "The workshop can write it once you confirm the order." : "The workshop hasn't sent it yet." : "This order can go ahead without one. Send one if anything is different from the shop's item."}</Text>}
        {open ? <SheetForm key={latest?.id ?? "new"} order={o} latest={latest} onDone={() => setWriting(false)} />
          : write && <Row><Button size="small" variant="secondary" onClick={() => setWriting(true)}>{latest ? o.agreement === "agreed" ? "Ask for a change" : "Send a corrected one" : "Write a job sheet"}</Button></Row>}
        {role === "admin" && latest?.status === "sent" && sheetsAllowed(o) && may("metal_orders", "edit") && <PhoneAnswer order={o} sheet={latest} />}
      </Stack>
    </Card>
  )
}

function SheetForm({ order: o, latest, onDone }: { order: OrderDetail; latest?: JobSheet; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const facts = o.items.filter((i) => i.metadata?.material || i.metadata?.finish)
  const each = (pick: (m: NonNullable<OrderDetail["items"][number]["metadata"]>) => unknown) => [...new Set(facts.map((i) => pick(i.metadata!)).filter(Boolean))].join("; ")
  // A change that was agreed is already in the order's price, so the next sheet starts from there.
  const change = latest && latest.status !== "agreed" ? latest.price_change : 0
  const [files, setFiles] = useState<string[]>(latest?.files ?? [...new Set(o.items.flatMap((i) => i.metadata?.design_files ?? []))].slice(0, 8))
  const [added, setAdded] = useState<File[]>([])
  const f = useForm({
    work: latest?.work ?? o.items.map((i) => [`${i.metadata?.pieces ?? i.quantity} × ${i.title}${i.subtitle ? `, ${i.subtitle}` : ""}`, i.metadata?.design_note].filter(Boolean).join("\n")).join("\n\n"),
    materials: latest?.materials ?? each((m) => [m.material, m.gauge].filter(Boolean).join(", ")), finish: latest?.finish ?? each((m) => m.finish),
    extras: latest?.extras ?? siteTerms(o.site_jobs), ready_by: latest?.ready_by ?? "", price: change > 0 ? "more" : change < 0 ? "less" : "same", amount: change ? String(Math.abs(change)) : "",
    reason: change ? latest?.price_reason ?? "" : "", deposit: String(latest && latest.status !== "agreed" ? latest.deposit_required : o.deposit_required),
  })
  const v = f.values
  const by = v.price === "same" ? 0 : (whole(v.amount) ?? 0) * (v.price === "less" ? -1 : 1)
  return (
    <Form submit="Send to the buyer" busy={act.isPending} extra={latest && <Button size="small" variant="transparent" type="button" onClick={onDone}>Cancel</Button>}
      onSubmit={() => act.mutate({
        done: "Job sheet sent to the buyer",
        run: async () => {
          await call(`orders/${o.order_id}/job-sheet`, {
            work: v.work, materials: v.materials, finish: v.finish, extras: v.extras, ready_by: v.ready_by, files: [...files, ...(await uploadFiles(call, added))],
            price_change: by, price_reason: by ? v.reason : null, deposit_required: whole(v.deposit) ?? 0,
          })
          onDone()
        },
      })}>
      <Field label="What you will make" hint="Each piece with its size, the design, which side it opens, and locks or handles"><Textarea {...f.bind("work")} required rows={6} maxLength={3000} /></Field>
      <Columns>
        <Field label="Materials and thickness"><Input {...f.bind("materials")} required placeholder="Mild steel, 16 gauge tube" /></Field>
        <Field label="Finish and colour"><Input {...f.bind("finish")} required placeholder="Primer and black gloss" /></Field>
        <Field label="Ready by"><Input {...f.bind("ready_by")} required type="date" min={new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date())} /></Field>
      </Columns>
      <Field label="Fitting, and what is not included (optional)"><Input {...f.bind("extras")} placeholder="We fit it. The mason's work is not included." /></Field>
      <Columns>
        <Field label="Price" hint={`Now ${kes(o.total)}`}><Select value={v.price} onChange={(price) => f.set({ price })} options={[["same", "Stays the same"], ["more", "Goes up by"], ["less", "Comes down by"]]} /></Field>
        {v.price !== "same" && <Field label="Amount (KES)" hint={`New total: ${Number.isNaN(by) ? "" : kes(o.total + by)}`}><Input {...f.bind("amount")} required inputMode="numeric" /></Field>}
        {v.price !== "same" && <Field label="Why"><Input {...f.bind("reason")} required placeholder="Thicker bar for the pattern" /></Field>}
        <Field label="Deposit before you start (KES)" hint={o.paid ? `${kes(o.paid)} already paid` : "0 for none"}><Input {...f.bind("deposit")} inputMode="numeric" /></Field>
      </Columns>
      <PickPhotos urls={files} onChange={setFiles} />
      <FilePicker label="Add a drawing, pictures or a video" media max={8 - files.length} onChange={setAdded} />
    </Form>
  )
}

function PhoneAnswer({ order: o, sheet }: { order: OrderDetail; sheet: JobSheet }) {
  const call = useCall()
  const act = useAction()
  const f = useForm({ answer: "agreed", note: "" })
  return (
    <Form submit="Record the answer" busy={act.isPending} onSubmit={() => act.mutate({
      done: "Answer recorded", run: () => call(`orders/${o.order_id}/job-sheet`, { sheet_id: sheet.id, answer: f.values.answer, note: f.values.note }),
    })}>
      <Text size="small">If the buyer can't use the shop, call {o.buyer_name}, read out every line, and record what they say.</Text>
      <Columns>
        <Field label="The buyer's answer"><Select value={f.values.answer} onChange={(answer) => f.set({ answer })} options={[["agreed", "Agrees to all of it"], ["changes", "Wants changes"]]} /></Field>
        <Field label={f.values.answer === "agreed" ? "How they agreed" : "What should change"} hint="The workshop sees this"><Input {...f.bind("note")} required placeholder={f.values.answer === "agreed" ? "On the phone, 24 December" : ""} /></Field>
      </Columns>
    </Form>
  )
}

/** One conversation for the buyer, the workshop and staff. */
export function Messages({ order: o, role }: { order: OrderDetail; role: "admin" | "vendor" }) {
  const may = useMay()
  const call = useCall()
  const act = useAction()
  const [files, setFiles] = useState<File[]>([])
  const [round, setRound] = useState(0)
  const f = useForm({ body: "" })
  const me = role === "admin" ? "admin" : "workshop"
  const names = { buyer: o.buyer_name, workshop: o.workshop?.name ?? "The workshop", admin: "Marketplace staff" }
  const write = may(role === "admin" ? "metal_orders" : "metal_quotes", "edit")
  if (!write && !o.messages.length) return null
  return (
    <Card title="Messages" action={o.waiting_since && <Badge size="2xsmall" color="orange">Reply to the buyer</Badge>}
      note={o.status === "placed" ? "Between you and the buyer. The workshop sees them once you confirm the order." : "The buyer, the workshop and marketplace staff all see these."}>
      <Stack gap={16}>
        {o.messages.length > 0 && (
          <ul style={{ display: "grid", gap: 8 }}>
            {o.messages.map((m) => (
              <li key={m.id} className={m.sender === me ? "mk-bubble mine" : "mk-bubble"}>
                <Text size="xsmall" className="text-ui-fg-subtle"><strong>{m.sender === me ? "You" : names[m.sender]}</strong> {dayTime(m.created_at)}</Text>
                {m.body && <Text size="small" style={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{m.body}</Text>}
                <Photos urls={m.files} />
              </li>
            ))}
          </ul>
        )}
        {write && (
          <Form submit="Send message" busy={act.isPending} onSubmit={() => act.mutate({
            done: "Message sent",
            run: async () => {
              await call(`orders/${o.order_id}/messages`, { body: f.values.body, files: await uploadFiles(call, files) })
              f.reset(); setFiles([]); setRound(round + 1)
            },
          })}>
            <Field label="Write a message"><Textarea {...f.bind("body")} required={!files.length} maxLength={2000} /></Field>
            <FilePicker key={round} label="Pictures or a video (optional)" media onChange={setFiles} />
          </Form>
        )}
      </Stack>
    </Card>
  )
}
