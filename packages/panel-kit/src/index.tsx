/** What the staff panel and the workshop panel share: calls to our own routes, wording and form pieces. */
import { Button, Container, Heading, Label, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createContext, type FormEvent, type ReactNode, useContext, useState } from "react"

export type Call = <T>(path: string, body?: object) => Promise<T>

export function createCall(baseUrl: string, scope: "admin" | "vendor", headers: () => Promise<Record<string, string>>): Call {
  return async <T,>(path: string, body?: object) => {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/${scope}/metal/${path}`, {
      method: body ? "POST" : "GET",
      headers: { ...(await headers()), "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.message ?? "Something went wrong. Try again.")
    return data as T
  }
}

const CallContext = createContext<Call | null>(null)
export const CallProvider = CallContext.Provider
export function useCall(): Call {
  const call = useContext(CallContext)
  if (!call) throw new Error("Wrap the page in CallProvider")
  return call
}

export type May = (what: string, right?: "view" | "edit" | "manage") => boolean
const MayContext = createContext<May>(() => true)
export const MayProvider = MayContext.Provider
/** What this person's role covers. The server decides; this only keeps buttons that would be refused off the page. */
export const useMay = () => useContext(MayContext)

export function useData<T>(path: string) {
  const call = useCall()
  return useQuery({ queryKey: ["metal", path], queryFn: () => call<T>(path), refetchInterval: 60_000 })
}

/** Runs a change, says how it went, and reloads what is on the page. */
export function useAction() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; done: string }) => run(),
    onSuccess: async (_, { done }) => {
      toast.success(done)
      await client.invalidateQueries({ queryKey: ["metal"] })
    },
    onError: (e) => toast.error(e.message),
  })
}

export const kes = (n: number) => `KES\u00a0${n.toLocaleString("en-KE")}`
export const day = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso))
export const dayTime = (iso: string) =>
  new Intl.DateTimeFormat("en-KE", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso))
/** Form text to a whole number, or null when left empty. */
export const whole = (text: string) => (text.trim() === "" ? null : Math.round(Number(text.replace(/,/g, ""))))

/** Layout is inline because the panels ship ready-made CSS without every utility class. */
export const Stack = ({ children, gap = 12 }: { children: ReactNode; gap?: number }) => <div style={{ display: "grid", gap, minWidth: 0 }}>{children}</div>
export const Columns = ({ children, min = 180 }: { children: ReactNode; min?: number }) => (
  <div style={{ display: "grid", gap: 12, alignItems: "start", gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))` }}>{children}</div>
)
export const Row = ({ children, spread }: { children: ReactNode; spread?: boolean }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: spread ? "space-between" : undefined }}>{children}</div>
)

export function Card({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Row spread><Heading level="h2">{title}</Heading>{action}</Row>
        {note && <Text size="small" className="text-ui-fg-subtle">{note}</Text>}
      </div>
      {children && <div className="px-6 py-4">{children}</div>}
    </Container>
  )
}

export function Load<T>({ query, children }: { query: { data?: T; error: Error | null }; children: (data: T) => ReactNode }) {
  if (query.data) return <>{children(query.data)}</>
  return <Container><Text role={query.error ? "alert" : "status"}>{query.error?.message ?? "Loading…"}</Text></Container>
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div style={{ display: "grid", gap: 4, minWidth: 0 }}>
      <Label size="small" weight="plus" style={{ display: "grid", gap: 4 }}>{label}{children}</Label>
      {hint && <Text size="xsmall" className="text-ui-fg-subtle">{hint}</Text>}
    </div>
  )
}

export const Select = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className="bg-ui-bg-field shadow-borders-base txt-compact-small text-ui-fg-base"
    style={{ height: 32, borderRadius: 6, paddingInline: 8, width: "100%" }}>
    {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
  </select>
)

export function Form({ onSubmit, submit, busy, children, extra }: { onSubmit: () => void; submit: string; busy: boolean; children: ReactNode; extra?: ReactNode }) {
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit() }}>
      <Stack>{children}<Row><Button size="small" type="submit" isLoading={busy}>{submit}</Button>{extra}</Row></Stack>
    </form>
  )
}

export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => (
  <dl style={{ display: "grid", gridTemplateColumns: "minmax(90px, auto) 1fr", gap: "6px 16px", margin: 0 }}>
    {rows.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
      <div key={k} style={{ display: "contents" }}><Text as="span" size="small" className="text-ui-fg-subtle">{k}</Text><Text as="div" size="small" style={{ overflowWrap: "anywhere" }}>{v}</Text></div>
    ))}
  </dl>
)

/** One number on a home page. It opens the list behind it, and stands out when somebody has to act. */
export const Stat = ({ label, value, note, to, act, onOpen }: { label: string; value: string | number; note?: string; to?: string; act?: boolean; onOpen: (to: string) => void }) => {
  const inside = (
    <Stack gap={2}>
      <Text size="small" className="text-ui-fg-subtle">{label}</Text>
      <span className="text-ui-fg-base tabular-nums" style={{ fontSize: 28, lineHeight: "34px", fontWeight: 600 }}>{value}</span>
      <Text size="xsmall" className={act ? "text-ui-tag-orange-text" : "text-ui-fg-muted"} style={{ minHeight: 20 }}>{note}</Text>
    </Stack>
  )
  const box = { display: "block", width: "100%", textAlign: "left", borderRadius: 8, padding: "14px 16px" } as const
  return to
    ? <button type="button" onClick={() => onOpen(to)} style={{ ...box, cursor: "pointer" }} className="bg-ui-bg-base shadow-elevation-card-rest hover:bg-ui-bg-base-hover">{inside}</button>
    : <div style={box} className="bg-ui-bg-base shadow-elevation-card-rest">{inside}</div>
}

export const Stats = ({ children }: { children: ReactNode }) => <Columns min={170}>{children}</Columns>

/** A short list on a home page, with a way to the full one. */
export function Todo<T>({ title, all, rows, empty, onAll, children }: { title: string; all: string; rows: T[]; empty: string; onAll: () => void; children: (row: T) => ReactNode }) {
  return (
    <Card title={title} action={<Button size="small" variant="transparent" onClick={onAll}>{all}</Button>}>
      {rows.length ? <ul className="divide-y">{rows.map((r, i) => <li key={i} className="py-3">{children(r)}</li>)}</ul> : <Text size="small" className="text-ui-fg-subtle">{empty}</Text>}
    </Card>
  )
}

export function greeting(name: string | null) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", hour: "numeric", hourCycle: "h23" }).format(new Date()))
  return `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}${name ? `, ${name}` : ""}`
}

/** "3 hours", for how long somebody has been waiting. */
export function waited(iso: string) {
  const hours = (Date.now() - +new Date(iso)) / 3_600_000
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`
  return hours < 1 ? "less than an hour" : hours < 48 ? say(Math.floor(hours), "hour") : say(Math.floor(hours / 24), "day")
}

export const Phone = ({ number }: { number: string }) => <a href={`tel:${number}`} className="text-ui-fg-interactive">{number}</a>

export const Photos = ({ urls }: { urls: string[] | null | undefined }) =>
  urls?.length ? (
    <Row>{urls.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Open full size" style={{ width: 88, height: 88, objectFit: "cover", borderRadius: 6 }} /></a>)}</Row>
  ) : null

const asDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("That file can't be read"))
    reader.readAsDataURL(file)
  })

/** Photos are shrunk to save mobile data. PDFs go as they are. */
export async function readFile(file: File): Promise<{ name: string; data: string }> {
  const name = file.name.slice(0, 100)
  if (file.type === "application/pdf") return { name, data: await asDataUrl(file) }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("Choose a photo") })
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return { name, data: canvas.toDataURL("image/jpeg", 0.82) }
}

export async function uploadPhotos(call: Call, files: File[]): Promise<string[]> {
  if (!files.length) return []
  const { files: stored } = await call<{ files: { url: string }[] }>("uploads", { files: await Promise.all(files.map(readFile)) })
  return stored.map((f) => f.url)
}

export const FilePicker = ({ label, onChange, accept = "image/*" }: { label: string; onChange: (files: File[]) => void; accept?: string }) => (
  <Field label={label}><input type="file" multiple accept={accept} className="txt-compact-small" style={{ maxWidth: "100%" }} onChange={(e) => onChange([...(e.target.files ?? [])].slice(0, 8))} /></Field>
)

export type Status = "placed" | "confirmed" | "preparing" | "ready_for_pickup" | "out_for_delivery" | "completed" | "cancelled" | "delivery_failed"
export const STATUS: Record<Status, { name: string; color: "grey" | "orange" | "blue" | "green" | "red" | "purple" }> = {
  placed: { name: "To confirm", color: "orange" },
  confirmed: { name: "Confirmed", color: "blue" },
  preparing: { name: "Being made", color: "blue" },
  ready_for_pickup: { name: "Ready for pickup", color: "purple" },
  out_for_delivery: { name: "Out for delivery", color: "purple" },
  completed: { name: "Completed", color: "green" },
  cancelled: { name: "Cancelled", color: "grey" },
  delivery_failed: { name: "Delivery missed", color: "red" },
}
export const OrderStatus = ({ status }: { status: Status }) => <StatusBadge color={STATUS[status].color}>{STATUS[status].name}</StatusBadge>

export type Dispute = {
  id: string; order_id: string; reason: string; photos: string[] | null; status: string; workshop_reply: string | null
  resolution: string | null; created_at: string; display_no?: number | null; buyer_name?: string | null; buyer_phone?: string | null
}

export function useForm<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState(initial)
  return {
    values,
    set: (patch: Partial<T>) => setValues((v) => ({ ...v, ...patch })),
    bind: (name: keyof T & string) => ({ name, value: values[name], onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: e.target.value })) }),
    reset: () => setValues(initial),
  }
}

export * from "./order"
