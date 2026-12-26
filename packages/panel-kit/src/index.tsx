/** What the staff panel and the workshop panel share: calls to our own routes, wording and form pieces. */
import { PinField, PinLink, type Spot, spotOf } from "@acme/map-pin"
import { Button, Container, Heading, Label, StatusBadge, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createContext, type FormEvent, type ReactNode, useContext, useState } from "react"

export type Call = <T>(path: string, body?: object | Blob) => Promise<T>

/** `whole` gives NaN for text it can't read. Stop there, so 1.500 is never saved as 2 shillings. */
const wholeOnly = (_key: string, value: unknown) => {
  if (Number.isNaN(value)) throw new Error("Type whole numbers only, like 1500 or 1,500")
  return value
}

export function createCall(baseUrl: string, scope: "admin" | "vendor", headers: () => Promise<Record<string, string>>): Call {
  return async <T,>(path: string, body?: object | Blob) => {
    const file = body instanceof Blob
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/${scope}/metal/${path}`, {
      method: body ? "POST" : "GET",
      headers: { ...(await headers()), "Content-Type": file ? "application/octet-stream" : "application/json" },
      body: file ? body : body && JSON.stringify(body, wholeOnly),
    })
    const data = await res.json().catch(() => ({}))
    if (res.status === 413) throw new Error("That file is too big. Send a shorter video.")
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
/** Form text to a whole number, null when left empty, or NaN when it isn't a whole number. */
export const whole = (text: string) => {
  const clean = text.replace(/[,\s]/g, "")
  return clean === "" ? null : /^\d+$/.test(clean) ? Number(clean) : NaN
}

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

/** A link for the "Map" row of `Facts`. Without a pin there is no row. */
export const mapFact = (at: Parameters<typeof spotOf>[0]) => { const spot = spotOf(at); return spot && <PinLink spot={spot}>Open location</PinLink> }

/** The map pin for a workshop's address. */
export function PlacePin({ value, onChange, hint }: { value: Spot | null; onChange: (spot: Spot | null) => void; hint?: string }) {
  const call = useCall()
  return <PinField value={value} onChange={onChange} hint={hint} title="Put the pin on the workshop" expand={async (link) => (await call<{ link: string }>("place", { link })).link} />
}
export { type Spot, spotOf }

/** One number on a home page. It opens the list behind it, and stands out when somebody has to act. */
export const Stat = ({ label, value, note, icon, to, act, onOpen }: { label: string; value: string | number; note?: string; icon: ReactNode; to?: string; act?: boolean; onOpen: (to: string) => void }) => {
  const inside = (
    <>
      <span className="mk-stat-top"><Text as="span" size="small" className="text-ui-fg-subtle">{label}</Text><span className={act ? "mk-icon act" : "mk-icon"} aria-hidden="true">{icon}</span></span>
      <span className={`mk-value${act ? " act" : ""}${String(value).length > 9 ? " long" : ""}`}>{value}</span>
      {note && <Text as="span" size="small" className="text-ui-fg-subtle">{note}</Text>}
    </>
  )
  return to
    ? <button type="button" onClick={() => onOpen(to)} className="mk-stat bg-ui-bg-base shadow-elevation-card-rest">{inside}</button>
    : <div className="mk-stat bg-ui-bg-base shadow-elevation-card-rest">{inside}</div>
}

export const Stats = ({ children }: { children: ReactNode }) => <div className="mk-stats">{children}</div>

/** The wide work column and the narrow one beside it. They stack on a small screen. */
export const TwoColumns = ({ children }: { children: [ReactNode, ReactNode] }) => <div className="mk-grid mk-two">{children.map((c, i) => <div key={i} className="mk-grid">{c}</div>)}</div>

/** A card whose rows run edge to edge. */
export function ListCard<T>({ title, note, all, rows, empty, onAll, children }: { title: string; note?: string; all?: string; rows: T[]; empty: string; onAll?: () => void; children: (row: T) => ReactNode }) {
  return (
    <Container className="p-0" style={{ overflow: "hidden", paddingBottom: 8 }}>
      <div style={{ padding: "18px 24px 8px" }}>
        <Row spread><Heading level="h2">{title}</Heading>{all && onAll && <Button size="small" variant="transparent" className="text-ui-fg-interactive" onClick={onAll}>{all}</Button>}</Row>
        {note && rows.length > 0 && <Text size="small" className="text-ui-fg-subtle">{note}</Text>}
      </div>
      {rows.length ? <ul className="mk-list">{rows.map((r, i) => <li key={i}>{children(r)}</li>)}</ul> : <Text size="small" className="text-ui-fg-subtle" style={{ padding: "4px 24px 14px" }}>{empty}</Text>}
    </Container>
  )
}

/** One row of a list card: a short code or initials, what it is, and a figure or a tag at the end. */
export function Line({ code, face, title, note, end, onOpen }: { code?: string; face?: string; title: ReactNode; note?: ReactNode; end?: ReactNode; onOpen?: () => void }) {
  const inside = (
    <>
      {code && <span className="mk-ref">{code}</span>}{face && <span className="mk-face" aria-hidden="true">{initials(face)}</span>}
      <span className="grow"><Text as="span" size="small" weight="plus">{title}</Text>{note && <Text as="span" size="small" className="text-ui-fg-subtle">{note}</Text>}</span>
      {end && <span className="end">{end}</span>}
    </>
  )
  return onOpen ? <button type="button" className="mk-line" onClick={onOpen}>{inside}</button> : <div className="mk-line">{inside}</div>
}
const initials = (name: string) => name.replace(/^Demo /, "").split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("")

/** How long somebody has waited. It turns orange after a day and red after three. */
export const Waiting = ({ since }: { since: string }) => {
  const hours = (Date.now() - +new Date(since)) / 3_600_000
  return <span className={`mk-tag ${hours > 72 ? "bad" : hours > 24 ? "warn" : ""}`}>{hours < 1 ? "Just now" : waited(since)}</span>
}

export function Progress({ title, note, done, total, doneText, leftText }: { title: string; note: string; done: number; total: number; doneText: string; leftText: string }) {
  const share = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  return (
    <Container style={{ padding: "18px 24px 20px" }}>
      <Stack gap={10}>
        <Row spread><div><Heading level="h2">{title}</Heading><Text size="small" className="text-ui-fg-subtle">{note}</Text></div><span className="mk-value act">{share}%</span></Row>
        <div className="mk-track" role="img" aria-label={`${title}: ${share}%`}><i style={{ width: `${share}%` }} /></div>
        <Row spread><Text size="small" weight="plus">{doneText}</Text><Text size="small" className="text-ui-fg-subtle">{leftText}</Text></Row>
      </Stack>
    </Container>
  )
}

/** How many orders sit at each step. Each step opens its own list. */
export const Stages = ({ title, counts, onOpen }: { title: string; counts: Partial<Record<Status, number>>; onOpen: (s: Status) => void }) => {
  const steps = (Object.keys(STATUS) as Status[]).filter((x) => x in counts && x !== "completed" && x !== "cancelled")
  const most = Math.max(1, ...steps.map((x) => counts[x] ?? 0))
  return (
    <Container className="p-0" style={{ overflow: "hidden", paddingBottom: 14 }}>
      <div style={{ padding: "18px 24px 8px" }}><Heading level="h2">{title}</Heading></div>
      {steps.map((x) => <button key={x} type="button" className="mk-stage" onClick={() => onOpen(x)}><span>{STATUS[x].name}</span><span>{counts[x] ? <i style={{ width: `${(100 * counts[x]) / most}%` }} /> : null}</span><b>{counts[x] ?? 0}</b></button>)}
    </Container>
  )
}

/** Money or orders for each of the last days, as thin bars. Point at a bar, or tab to it, to read it. */
export function DayBars({ title, note, days, say }: { title: string; note: string; days: { day: string; value: number }[]; say: (n: number) => string }) {
  // One or two bars say less than the figures above them.
  if (days.filter((d) => d.value).length < 3) return null
  const most = Math.max(1, ...days.map((d) => d.value))
  const name = (iso: string) => new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(iso))
  return (
    <Container style={{ padding: "18px 24px" }}>
      <Stack gap={14}>
        <div><Heading level="h2">{title}</Heading><Text size="small" className="text-ui-fg-subtle">{note}</Text></div>
        <div>
          <div className="mk-bars">{days.map((d) => <span key={d.day} tabIndex={d.value ? 0 : -1} role="img" aria-label={`${name(d.day)}: ${say(d.value)}`}><i style={{ height: `${(100 * d.value) / most}%` }} /><em>{name(d.day)}<br /><strong>{say(d.value)}</strong></em></span>)}</div>
          <div className="mk-axis"><Text size="xsmall" className="text-ui-fg-subtle">{name(days[0].day)}</Text><Text size="xsmall" className="text-ui-fg-subtle">Today</Text></div>
        </div>
      </Stack>
    </Container>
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

export const isVideo = (url: string) => /\.(mp4|mov|webm)$/i.test(url)

export const Photos = ({ urls }: { urls: string[] | null | undefined }) =>
  urls?.length ? (
    <Row>{urls.map((u) => isVideo(u)
      ? <video key={u} src={`${u}#t=0.1`} controls playsInline preload="metadata" aria-label="Video" style={{ width: 220, height: 140, background: "#15191c", borderRadius: 6 }} />
      : <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Open full size" style={{ width: 88, height: 88, objectFit: "cover", borderRadius: 6 }} /></a>)}</Row>
  ) : null

/** Pictures and videos that are already there, to put in order or take away. */
export const PickPhotos = ({ urls, onChange, order }: { urls: string[]; onChange: (urls: string[]) => void; order?: boolean }) =>
  urls.length ? (
    <ul className="mk-thumbs">
      {urls.map((u, i) => (
        <li key={u}>
          <Photos urls={[u]} />
          <Row>
            {order && i > 0 && <Button size="small" type="button" variant="transparent" onClick={() => onChange([u, ...urls.filter((x) => x !== u)])}>Show first<span className="sr-only">, file {i + 1}</span></Button>}
            <Button size="small" type="button" variant="transparent" onClick={() => onChange(urls.filter((x) => x !== u))}>Remove<span className="sr-only"> file {i + 1}</span></Button>
          </Row>
        </li>
      ))}
    </ul>
  ) : null

/** The pictures and videos of one item. Each change is saved with the form's button. */
export function MediaForm({ media, max = 12, save, onDone }: { media: string[]; max?: number; save: (media: string[]) => Promise<unknown>; onDone: () => void }) {
  const call = useCall()
  const act = useAction()
  const [urls, setUrls] = useState(media)
  const [files, setFiles] = useState<File[]>([])
  return (
    <Form submit="Save pictures" busy={act.isPending} extra={<Button size="small" variant="transparent" type="button" onClick={onDone}>Cancel</Button>}
      onSubmit={() => act.mutate({ done: "Pictures saved", run: async () => { await save([...urls, ...(await uploadFiles(call, files))]); onDone() } })}>
      <PickPhotos urls={urls} onChange={setUrls} order />
      <FilePicker label="Add pictures or videos" media max={max - urls.length} onChange={setFiles} />
    </Form>
  )
}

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

export const MAX_VIDEO_MB = 40

/** Sends pictures and videos, and gives back their addresses in the same order. */
export async function uploadFiles(call: Call, files: File[]): Promise<string[]> {
  if (files.some((f) => f.type.startsWith("video/") && f.size > MAX_VIDEO_MB * 1024 * 1024)) throw new Error(`A video can be up to ${MAX_VIDEO_MB} MB. Send a shorter one.`)
  const urls: string[] = []
  for (const file of files) {
    urls.push(file.type.startsWith("video/")
      ? (await call<{ file: { url: string } }>("uploads/video", file)).file.url
      : (await call<{ files: { url: string }[] }>("uploads", { files: [await readFile(file)] })).files[0].url)
  }
  return urls
}

export const FilePicker = ({ label, onChange, media, max = 8, accept = media ? "image/*,video/*" : "image/*" }: {
  label: string; onChange: (files: File[]) => void; accept?: string; media?: boolean; max?: number
}) => max < 1 ? null : (
  <Field label={label} hint={media ? `Up to ${max} ${max === 1 ? "file" : "files"}. Videos up to ${MAX_VIDEO_MB} MB.` : undefined}><input type="file" multiple accept={accept} className="txt-compact-small" style={{ maxWidth: "100%" }} onChange={(e) => onChange([...(e.target.files ?? [])].slice(0, max))} /></Field>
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

export * from "./job"
export * from "./order"
export * from "./site"
