export type Pricing = {
  mode: "fixed" | "per_sqft" | "per_metre"
  rate: number
  min_charge: number
  min_width_mm: number | null
  max_width_mm: number | null
  min_height_mm: number | null
  max_height_mm: number | null
}
export type Rating = { average: number; count: number } | null

export type Item = {
  offer_id: string; handle: string; title: string; description: string | null
  thumbnail: string | null; images: string[]; videos: string[]
  categories: { name: string; handle: string }[]
  workshop: { id: string; name: string; handle: string; address: string | null }
  pricing: Pricing; size_class: "S" | "M" | "L" | "XL"; lead_time_days: number
  material: string | null; gauge: string | null; finish: string | null; rating: Rating
  services: OfferedService[]
}

/** Work at the buyer's place that can be chosen with an order. */
export type OrderKind = "measuring" | "removal" | "installation"
export type SiteKind = OrderKind | "repair" | "repaint" | "servicing"
/** A null price means the workshop names it after a look. */
export type OfferedService = { kind: OrderKind; price: number | null; note: string | null }
export type SiteJob = {
  id: string; kind: SiteKind; status: "asked" | "offered" | "agreed" | "done" | "cancelled"; covers: string; price: number | null; files: string[] | null
  site_address: string | null; lat: number | null; lng: number | null; wanted_on: string | null; visit_on: string | null; offer_note: string | null
  done_at: string | null; done_note: string | null; done_photos: string[] | null; cancel_reason: string | null
  payment: { amount: number; method: string; mpesa_code: string | null; received_at: string } | null
}

export type Workshop = {
  id: string; name: string; handle: string; description: string | null; address: string | null; opening_hours: string | null
  lat: number | null; lng: number | null; categories: string[]; work_photos: string[]; verified_at: string; rating: Rating
}

export type Zone = {
  id: string; name: string; areas: string | null; kind: "delivery" | "courier"
  rate_s: number | null; rate_m: number | null; rate_l: number | null; rate_xl: number | null
}

export type BasketLine = {
  offer_id: string; handle: string; workshop: string; title: string; category: string; quantity: number
  width_mm: number | null; height_mm: number | null
  /** Missing on lines kept from before designs were chosen on the item's page. */
  id?: string; design_note?: string
  /** Files that wait in this browser, by their id in held-files.ts. */
  held_files?: string[]
}

export type Draft = {
  seller_id: string; workshop_name: string; items_total: number; delivery_fee: number; delivery_fee_pending: boolean
  items: { title: string; subtitle: string | null; quantity: number; unit_price: number; offer_id: string; metadata: { width_mm: number | null; height_mm: number | null }; offered: OfferedService[] }[]
  /** Paid after the work is done, so it isn't in any total. */
  jobs: { kind: OrderKind; covers: string; price: number | null }[]
}

export type Status =
  | "placed" | "confirmed" | "preparing" | "ready_for_pickup" | "out_for_delivery" | "completed" | "cancelled" | "delivery_failed"

export type OrderRow = {
  order_id: string; display_no: number; status: Status; kind: "catalogue" | "custom"; method: "pickup" | "delivery" | "courier"
  total: number; paid: number; due: number; items_total: number; delivery_fee: number; delivery_fee_pending: boolean
  deposit_required: number; created_at: string; workshop: { name: string; handle: string } | null
  /** Where the job sheet stands. `none` means this order doesn't need one. */
  agreement: "none" | "to_write" | "waiting" | "changes" | "agreed"
}

export type JobSheet = {
  id: string; version: number; work: string; materials: string; finish: string; extras: string | null; ready_by: string; files: string[] | null
  price_change: number; price_reason: string | null; total: number; deposit_required: number; status: "sent" | "changes" | "agreed" | "replaced"
  answer_note: string | null; answered_by: "buyer" | "admin" | null; answered_at: string | null; created_at: string
}

export type Order = OrderRow & {
  code: string | null; site_address: string | null; lat: number | null; lng: number | null; zone_name: string | null; cancel_reason: string | null
  rider_name: string | null; rider_phone: string | null; warranty_until: string | null; my_rating: number | null
  items: { id: string; title: string; subtitle: string | null; quantity: number; unit_price: number; metadata: { design_note?: string; design_files?: string[] } | null }[]
  job_sheets: JobSheet[]
  site_jobs: SiteJob[]; can_ask: SiteKind[]
  messages: { id: string; sender: "buyer" | "workshop" | "admin"; body: string; files: string[] | null; created_at: string }[]
  events: { to_status: Status; note: string | null; created_at: string }[]
  payments: { id: string; amount: number; method: string; mpesa_code: string | null; received_at: string }[]
  milestones: { id: string; name: string; amount: number; done_at: string | null; photos: string[] | null; note: string | null }[]
  disputes: { id: string; reason: string; status: string; workshop_reply: string | null; resolution: string | null }[]
  workshop_contact: {
    phone: string | null; till_number: string | null; address: string | null; opening_hours: string | null; lat: number | null; lng: number | null
  } | null
}

export type Quote = {
  id: string; total: number; deposit_percent: number; lead_time_days: number; warranty_days: number; includes_delivery: boolean
  valid_until: string; updated_at: string; notes: string | null; status: "sent" | "accepted" | "declined" | "withdrawn"; size_class: Item["size_class"]
  lines: { kind: string; label: string; amount: number }[]
}

export type QuoteRequest = {
  id: string; display_id: number; item_type: string; description: string; category: string; status: "open" | "accepted" | "cancelled"
  width_mm: number | null; height_mm: number | null; quantity: number; material: string; gauge: string | null; finish: string | null
  site_address: string; lat: number | null; lng: number | null; photos: string[] | null; site_work: OrderKind[] | null; created_at: string; order_id: string | null; quote_count?: number
  workshops: {
    seller_id: string; name: string; handle: string | null; rating: Rating; quote: Quote | null
    messages: { id: string; sender: "buyer" | "workshop"; body: string; created_at: string }[]
  }[]
}
