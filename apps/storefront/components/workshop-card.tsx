import Link from "next/link"
import { WORK_NAMES } from "@/lib/samples"
import type { Item, Workshop } from "@/lib/types"
import { Icon } from "./icons"
import { RatingText } from "./item-card"

export function WorkshopCard({ workshop: w, items }: { workshop: Workshop; items: Item[] }) {
  // Real photos of their work first. Pictures of what they sell fill the gap until they add some.
  const pictures = [...w.work_photos, ...items.flatMap((i) => i.thumbnail ?? [])].slice(0, 3)
  return (
    <Link href={`/workshops/${w.handle}`} className="shop-card">
      {pictures.length > 0 && <div className="trio">{pictures.map((p) => <img key={p} src={p} alt="" loading="lazy" />)}</div>}
      <div className="stack-sm">
        <h3>{w.name}</h3>
        <span className="checked"><Icon name="check" size={18} />Checked by us</span>
        {w.address && <span className="muted">{w.address}</span>}
        <span className="small">{w.categories.slice(0, 4).map((c) => WORK_NAMES[c] ?? c).join(", ")}{w.categories.length > 4 && ` and ${w.categories.length - 4} more`}</span>
        <RatingText rating={w.rating} />
      </div>
    </Link>
  )
}
