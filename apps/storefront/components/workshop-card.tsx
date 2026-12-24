import Link from "next/link"
import { isSample, WORK_NAMES } from "@/lib/samples"
import type { Item, Workshop } from "@/lib/types"
import { Icon } from "./icons"
import { RatingText } from "./item-card"

export const Initials = ({ name }: { name: string }) => (
  <span className="initials" aria-hidden="true">{name.replace(/^Demo /, "").split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("")}</span>
)

export function WorkshopCard({ workshop: w, items }: { workshop: Workshop; items: Item[] }) {
  // Real photos of their work first. Pictures of what they sell fill the gap until they add some.
  const [cover] = [...w.work_photos, ...items.flatMap((i) => i.thumbnail ?? [])]
  return (
    <Link href={`/workshops/${w.handle}`} className="shop-card">
      <div className="shop-cover">{cover && <img src={cover} alt="" loading="lazy" />}{isSample(cover ?? null) && <span className="sample">Sample picture</span>}</div>
      <div className="shop-about">
        <Initials name={w.name} />
        <h3>{w.name}</h3>
        <span className="checked"><Icon name="shield" size={18} />Checked and visited</span>
        <ul className="facts">
          {w.address && <li><Icon name="pin" size={18} />{w.address}</li>}
          <li><Icon name="layers" size={18} />{items.length} {items.length === 1 ? "item" : "items"}</li>
          {w.rating && <li><RatingText rating={w.rating} /></li>}
        </ul>
        <span className="chips">{w.categories.slice(0, 3).map((c) => <span key={c}>{WORK_NAMES[c] ?? c}</span>)}{w.categories.length > 3 && <span>+{w.categories.length - 3}</span>}</span>
      </div>
    </Link>
  )
}
