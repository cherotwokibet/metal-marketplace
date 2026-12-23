import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { parse } from "../../../../lib/errors"
import { workshopSelf } from "../../../../lib/schemas"
import { services } from "../../../../lib/services"
import { sellerOf } from "../../../../lib/vendor"
import { saveWorkshopProfileWorkflow } from "../../../../workflows/workshops"

type Profile = Awaited<ReturnType<ReturnType<typeof services>["workshops"]["listWorkshopProfiles"]>>[number]

const visible = (p?: Profile) =>
  p && {
    phone: p.phone, till_number: p.till_number, address: p.address, opening_hours: p.opening_hours, lat: p.lat, lng: p.lng,
    categories: p.categories, work_photos: p.work_photos, verified_at: p.verified_at, trial_ends_at: p.trial_ends_at,
    trial_order_limit: p.trial_order_limit, commission_catalogue_bps: p.commission_catalogue_bps, commission_custom_bps: p.commission_custom_bps,
  }

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const s = services(req.scope)
  const { seller_id } = sellerOf(req)
  const [[profile], commission] = await Promise.all([
    s.workshops.listWorkshopProfiles({ seller_id }),
    s.payments.listCommissionEntries({ seller_id }, { order: { created_at: "DESC" }, take: 500 }),
  ])
  res.json({ profile: visible(profile) ?? null, commission })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await saveWorkshopProfileWorkflow(req.scope).run({
    input: { ...parse(workshopSelf, req.body), seller_id: sellerOf(req).seller_id },
  })
  res.json({ profile: visible(result) })
}
