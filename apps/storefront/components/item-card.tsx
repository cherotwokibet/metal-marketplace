import Link from "next/link"
import { days, fromPrice, itemHref, kes, rateLabel } from "@/lib/format"
import { isSample } from "@/lib/samples"
import type { Item, Rating } from "@/lib/types"
import { Drawing } from "./drawing"
import { SaveButton } from "./save-button"

export const RatingText = ({ rating }: { rating: Rating }) =>
  rating ? <span className="small rating"><span aria-hidden="true">★</span> {rating.average} <span className="muted">({rating.count} {rating.count === 1 ? "review" : "reviews"})</span></span> : null

export function ItemCard({ item }: { item: Item }) {
  const p = item.pricing
  const sized = p.mode !== "fixed"
  return (
    <article className="item">
      <Link href={itemHref(item.handle, item.workshop.handle)}>
        <div className="art">
          {item.thumbnail ? <img src={item.thumbnail} alt="" loading="lazy" width={800} height={600} /> : <Drawing category={item.categories[0]?.handle ?? ""} />}
          {item.lead_time_days <= 1 && <span className="badge">{item.lead_time_days ? "Ready in a day" : "Ready now"}</span>}
          {isSample(item.thumbnail) && <span className="sample">Sample picture</span>}
        </div>
        <div className="about">
          <span className="price num">{sized && p.min_charge ? <>From {kes(fromPrice(p))}</> : rateLabel(p)}</span>
          <h3>{item.title}</h3>
          <span className="small muted num">{sized ? (p.min_charge ? `${rateLabel(p)}, made to your size` : "Made to your size") : "One standard size"}</span>
          <span className="small muted">{item.workshop.name}</span>
          <span className="small foot-line">{item.lead_time_days > 1 && <span>{days(item.lead_time_days)}</span>}<RatingText rating={item.rating} /></span>
        </div>
      </Link>
      <SaveButton offer_id={item.offer_id} title={item.title} />
    </article>
  )
}
