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
  thumbnail: string | null; images: string[]
  categories: { name: string; handle: string }[]
  workshop: { id: string; name: string; handle: string; address: string | null }
  pricing: Pricing; size_class: "S" | "M" | "L" | "XL"; lead_time_days: number
  material: string | null; gauge: string | null; finish: string | null; rating: Rating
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
}

export type Draft = {
  seller_id: string; workshop_name: string; items_total: number; delivery_fee: number; delivery_fee_pending: boolean
  items: { title: string; subtitle: string | null; quantity: number; unit_price: number; offer_id: string }[]
}

export type Status =
  | "placed" | "confirmed" | "preparing" | "ready_for_pickup" | "out_for_delivery" | "completed" | "cancelled" | "delivery_failed"

export type OrderRow = {
  order_id: string; display_no: number; status: Status; kind: "catalogue" | "custom"; method: "pickup" | "delivery" | "courier"
  total: number; paid: number; due: number; items_total: number; delivery_fee: number; delivery_fee_pending: boolean
  deposit_required: number; created_at: string; workshop: { name: string; handle: string } | null
}

export type Order = OrderRow & {
  code: string | null; site_address: string | null; zone_name: string | null; cancel_reason: string | null
  rider_name: string | null; rider_phone: string | null; warranty_until: string | null; my_rating: number | null
  items: { id: string; title: string; subtitle: string | null; quantity: number; unit_price: number }[]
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
  site_address: string; photos: string[] | null; created_at: string; order_id: string | null; quote_count?: number
  workshops: {
    seller_id: string; name: string; handle: string | null; rating: Rating; quote: Quote | null
    messages: { id: string; sender: "buyer" | "workshop"; body: string; created_at: string }[]
  }[]
}
