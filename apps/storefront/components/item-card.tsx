import Link from "next/link"
import { days, fromPrice, itemHref, kes, rateLabel } from "@/lib/format"
import { site, whatsappLink } from "@/lib/site"
import type { Size } from "@/lib/search"
import type { Item, Rating } from "@/lib/types"
import { CardMedia } from "./card-media"
import { Icon } from "./icons"
import { SaveButton } from "./save-button"

export const RatingText = ({ rating, short }: { rating: Rating; short?: boolean }) =>
  rating ? <span className="rating num"><span aria-hidden="true">★</span> {rating.average} <span className="muted">({rating.count}<span className={short ? "sr" : undefined}> {rating.count === 1 ? "review" : "reviews"}</span>)</span></span> : null

export function ItemCard({ item, size, price }: { item: Item; size?: Size | null; price?: number | null }) {
  const p = item.pricing
  const sized = p.mode !== "fixed"
  // The size a buyer searched for goes along, so the item opens with its price.
  const href = itemHref(item.handle, item.workshop.handle) + (sized && size?.w ? `&w=${size.w}` : "") + (p.mode === "per_sqft" && size?.h ? `&h=${size.h}` : "")
  return (
    <article className="item">
      <CardMedia pictures={(item.images.length ? item.images : [item.thumbnail ?? ""]).filter(Boolean).slice(0, 5)} title={item.title} category={item.categories[0]?.handle ?? ""} />
      <span className="badge"><Icon name="shield" size={16} />Checked workshop</span>
      <SaveButton offer_id={item.offer_id} title={item.title} />
      <div className="about">
        <p className="price num">{price && size ? <>{kes(price)} <small>for {size.label}</small></> : sized && p.min_charge ? <><small>From</small> {kes(fromPrice(p))}</> : rateLabel(p)}</p>
        <h3><Link href={href} className="cover">{item.title}</Link></h3>
        <ul className="facts">
          <li><Icon name="clock" size={18} />{item.lead_time_days ? days(item.lead_time_days).replace("Ready in ", "") : "Ready now"}</li>
          <li className="num"><Icon name="ruler" size={18} />{sized ? (p.min_charge ? rateLabel(p).replace(" per ", " / ") : "Your size") : "Standard size"}</li>
        </ul>
        <p className="maker"><span>{item.workshop.name}</span><RatingText rating={item.rating} short /></p>
        <div className="card-actions">
          <Link href={href} className="btn soft" tabIndex={-1} aria-hidden="true">{sized && !price ? "Enter your size" : "See this item"}</Link>
          {site.whatsapp && <a className="btn chat" href={whatsappLink(`Hello, I have a question about the ${item.title} from ${item.workshop.name}.`)} target="_blank" rel="noreferrer"><Icon name="chat" size={20} />WhatsApp<span className="sr"> about {item.title}</span></a>}
        </div>
      </div>
    </article>
  )
}
