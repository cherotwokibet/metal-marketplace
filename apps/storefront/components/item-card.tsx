import Link from "next/link"
import { days, itemHref, rateLabel } from "@/lib/format"
import type { Item, Rating } from "@/lib/types"
import { Drawing } from "./drawing"

export const RatingText = ({ rating }: { rating: Rating }) =>
  rating ? <span className="small">★ {rating.average} from {rating.count} {rating.count === 1 ? "review" : "reviews"}</span> : null

export function ItemCard({ item }: { item: Item }) {
  return (
    <Link href={itemHref(item.handle, item.workshop.handle)} className="item">
      <div className="art">
        {item.thumbnail ? <img src={item.thumbnail} alt="" loading="lazy" /> : <Drawing category={item.categories[0]?.handle ?? ""} />}
      </div>
      <div className="about">
        <h3>{item.title}</h3>
        <span className="price num">{rateLabel(item.pricing)}</span>
        <span className="small muted">{item.workshop.name}</span>
        <span className="small muted">{days(item.lead_time_days)}</span>
        <RatingText rating={item.rating} />
      </div>
    </Link>
  )
}
