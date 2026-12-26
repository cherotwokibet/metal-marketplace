import { PinLink } from "@acme/map-pin"
import { spotOf } from "@acme/map-pin/place"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Icon } from "@/components/icons"
import { ItemCard, RatingText } from "@/components/item-card"
import { day } from "@/lib/format"
import { Initials } from "@/components/workshop-card"
import { isSample, WORK_NAMES } from "@/lib/samples"
import { getItems, getWorkshops } from "@/lib/server"

type Props = { params: Promise<{ handle: string }> }
const find = async (params: Props["params"]) => {
  const { handle } = await params
  return (await getWorkshops()).find((w) => w.handle === decodeURIComponent(handle))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = await find(params)
  return w ? { title: w.name, description: w.description ?? undefined } : {}
}

export default async function WorkshopPage({ params }: Props) {
  const w = await find(params)
  if (!w) notFound()
  const items = (await getItems()).filter((i) => i.workshop.id === w.id)
  const cover = w.work_photos[0] ?? items[0]?.thumbnail ?? null
  return (
    <div className="stack-lg">
      <div className="panel stack shop-page">
        {cover && <div className="shop-cover"><img src={cover} alt="" />{isSample(cover) && <span className="sample">Sample picture</span>}</div>}
        <div className="shop-title">
          <Initials name={w.name} />
          <div className="stack-sm"><h1>{w.name}</h1><span className="checked"><Icon name="shield" size={18} />Checked and visited by us, {day(w.verified_at)}</span><RatingText rating={w.rating} /></div>
          <Link href="/quote" className="btn">Ask for a quote</Link>
        </div>
        {w.description && <p>{w.description}</p>}
        <dl className="specs">
          {w.address && <><dt>Address</dt><dd>{w.address} <PinLink spot={spotOf(w)} /></dd></>}
          {w.opening_hours && <><dt>Open</dt><dd>{w.opening_hours}</dd></>}
          <dt>Makes</dt><dd>{w.categories.map((c) => WORK_NAMES[c] ?? c).join(", ")}</dd>
        </dl>
        {w.work_photos.length > 0 && <div className="photos">{w.work_photos.map((p) => <a key={p} href={p}><img src={p} alt={`Work by ${w.name}`} loading="lazy" /></a>)}</div>}
      </div>
      {items.length > 0 && <section className="stack"><h2>Items from this workshop</h2><div className="grid">{items.map((i) => <ItemCard key={i.offer_id} item={i} />)}</div></section>}
    </div>
  )
}
