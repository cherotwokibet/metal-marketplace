import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Icon, type IconName } from "@/components/icons"
import { ItemCard, RatingText } from "@/components/item-card"
import { ItemRow } from "@/components/item-row"
import { SizePicker } from "@/components/size-picker"
import { Initials } from "@/components/workshop-card"
import { days, itemHref, kes, rateLabel } from "@/lib/format"
import { SITE_WORK } from "@/lib/site-work"
import { getItems, getZones } from "@/lib/server"
import type { Item } from "@/lib/types"

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ from?: string; w?: string; h?: string }> }

async function find({ params, searchParams }: Props) {
  const [{ handle }, { from }, all] = await Promise.all([params, searchParams, getItems()])
  const sellers = all.filter((i) => i.handle === decodeURIComponent(handle))
  const item = sellers.find((i) => i.workshop.handle === from) ?? sellers[0]
  const kinds = item?.categories.map((c) => c.handle) ?? []
  const rest = all.filter((i) => i.handle !== item?.handle)
  // The same kind first, then other work from the same shop floor.
  const like = [...rest.filter((i) => i.categories.some((c) => kinds.includes(c.handle))), ...rest.filter((i) => i.workshop.id === item?.workshop.id && !i.categories.some((c) => kinds.includes(c.handle)))].slice(0, 8)
  return { item, others: sellers.filter((i) => i !== item), like }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { item } = await find(props)
  return item ? { title: item.title, description: item.description ?? undefined, openGraph: item.thumbnail ? { images: [item.thumbnail] } : undefined } : {}
}

const RATE = { S: "rate_s", M: "rate_m", L: "rate_l", XL: "rate_xl" } as const
const size = (text?: string) => { const n = Number(text); return Number.isInteger(n) && n > 0 && n <= 50_000 ? n : null }

export default async function ItemPage(props: Props) {
  const [{ item, others, like }, zones, { w, h }] = await Promise.all([find(props), getZones(), props.searchParams])
  if (!item) notFound()
  const specs = ([["steel", "Material", item.material], ["layers", "Section", item.gauge], ["brush", "Finish", item.finish], ["clock", "Time", `${days(item.lead_time_days)} after we confirm`]] as [IconName, string, string | null][]).filter(([, , v]) => v)
  const [category] = item.categories
  return (
    <div className="stack-lg">
      <nav aria-label="You are here" className="crumbs">
        <Link href="/items">Shop</Link>{category && <><span aria-hidden="true">/</span><Link href={`/items?category=${category.handle}`}>{category.name}</Link></>}
      </nav>
      <SizePicker key={item.offer_id} item={item} start={{ width: size(w), height: size(h) }}>
        <div className="stack-sm">
          <h1>{item.title}</h1>
          <p className="total brand-text">{rateLabel(item.pricing)}</p>
          {item.description && <p>{item.description}</p>}
        </div>
        <dl className="spec-tiles">
          {specs.map(([icon, k, v]) => <div key={k}><Icon name={icon} size={24} /><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <Link href={`/workshops/${item.workshop.handle}`} className="made-by">
          <Initials name={item.workshop.name} />
          <span><strong>{item.workshop.name}</strong><span className="checked"><Icon name="shield" size={18} />Checked and visited</span></span>
          <RatingText rating={item.rating} />
        </Link>
        {others.length > 0 && <Others others={others} />}
      </SizePicker>

      <section className="stack">
        <h2>Getting it to you</h2>
        <dl className="fees">
          <div><Icon name="shop" /><dt>Collect it yourself</dt><dd><strong>Free</strong></dd><dd className="muted">{item.workshop.address ?? item.workshop.name}</dd></div>
          {zones.map((z) => {
            const fee = z[RATE[item.size_class]]
            return <div key={z.id}><Icon name={z.kind === "courier" ? "orders" : "truck"} /><dt>{z.name}</dt><dd><strong className="num">{fee === null ? "Agreed on the call" : kes(fee)}</strong></dd>{z.areas && <dd className="muted">{z.areas}</dd>}</div>
          })}
        </dl>
      </section>
      {item.services.length > 0 && (
        <section className="stack">
          <div className="stack-sm"><h2>Installation and other work</h2><p className="muted">{item.workshop.name} can do this at your place around Eldoret. Choose it when you order, and pay after it's done.</p></div>
          <dl className="fees">
            {item.services.map((s) => (
              <div key={s.kind}><Icon name={s.kind === "measuring" ? "ruler" : "tools"} /><dt>{SITE_WORK[s.kind].name}</dt><dd><strong className="num">{s.price === null ? "Price after a look" : s.price ? `${kes(s.price)}${s.kind === "measuring" ? "" : " each"}` : "Free"}</strong></dd><dd className="muted">{s.note ?? SITE_WORK[s.kind].about}</dd></div>
            ))}
            <div><Icon name="shield" /><dt>Repairs</dt><dd><strong>Free under warranty</strong></dd><dd className="muted">Ask from your order, at any time after you get the item.</dd></div>
          </dl>
        </section>
      )}
      {like.length > 0 && <ItemRow title="You may also need" more="/items">{like.map((i) => <li key={i.offer_id}><ItemCard item={i} /></li>)}</ItemRow>}
    </div>
  )
}

const Others = ({ others }: { others: Item[] }) => (
  <p>Also made by {others.map((o, i) => (
    <span key={o.offer_id}>{i > 0 && ", "}<Link href={itemHref(o.handle, o.workshop.handle)}>{o.workshop.name}</Link> ({rateLabel(o.pricing)})</span>
  ))}</p>
)
