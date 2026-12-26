import { PinLink } from "@acme/map-pin"
import { spotOf } from "@acme/map-pin/place"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Media } from "@/components/media"
import { QuoteCompare } from "@/components/quote-compare"
import { SignIn } from "@/components/sign-in"
import { SITE_WORK } from "@/lib/site-work"
import { getMine, getZones, isSignedIn } from "@/lib/server"
import type { QuoteRequest } from "@/lib/types"

export const metadata: Metadata = { title: "Your quotes" }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }

export default async function QuotePage({ params, searchParams }: Props) {
  const { id } = await params
  if (!(await isSignedIn())) return <div className="narrow"><SignIn why="Sign in with the number you used to see these quotes." /></div>
  const [data, zones] = await Promise.all([getMine<{ request: QuoteRequest }>(`quote-requests/${encodeURIComponent(id)}`), getZones()])
  if (!data) notFound()
  const r = data.request
  return (
    <div className="stack">
      <h1>{r.item_type}</h1>
      {(await searchParams).new && <p role="status" className="notice good">Sent to {r.workshops.length} {r.workshops.length === 1 ? "workshop" : "workshops"}. We'll text you when a quote comes in.</p>}
      {r.status === "accepted" && r.order_id && <p className="notice good">You accepted a quote. <Link href={`/orders/${r.order_id}`}>See the order</Link></p>}
      {r.status === "cancelled" && <p className="notice">You cancelled this request.</p>}
      <div className="split">
        <QuoteCompare request={r} zones={zones} />
        <section className="panel stack">
          <h2>What you asked for</h2>
          <p style={{ whiteSpace: "pre-line" }}>{r.description}</p>
          <dl className="specs">
            {r.width_mm && <><dt>Size</dt><dd className="num">{r.width_mm}{r.height_mm && ` × ${r.height_mm}`} mm</dd></>}
            <dt>Quantity</dt><dd>{r.quantity}</dd><dt>Material</dt><dd>{r.material}</dd>
            {r.finish && <><dt>Finish</dt><dd>{r.finish}</dd></>}
            {!!r.site_work?.length && <><dt>At your place</dt><dd>{r.site_work.map((k) => SITE_WORK[k].name).join(", ")}</dd></>}
            <dt>For</dt><dd>{r.site_address} <PinLink spot={spotOf(r)}>See the pin</PinLink></dd>
          </dl>
          <Media files={r.photos} alt="Your design" />
        </section>
      </div>
    </div>
  )
}
