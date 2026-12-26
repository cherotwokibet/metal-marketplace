export type Profile = {
  is_anchor: boolean; owner_name: string | null; owner_id_number: string | null; kra_pin: string | null; is_vat_registered: boolean
  documents: { kind: string; name: string }[] | null; phone: string | null; till_number: string | null; address: string | null; lat: number | null; lng: number | null; opening_hours: string | null
  categories: string[] | null; work_photos: string[] | null; visit_date: string | null; visit_note: string | null; verified_at: string | null
  trial_ends_at: string | null; trial_order_limit: number | null; commission_catalogue_bps: number; commission_custom_bps: number
}
export type WorkshopRow = {
  id: string; name: string; email: string | null; status: string; created_at: string; profile: Profile | null; rating: { average: number; count: number } | null
}
