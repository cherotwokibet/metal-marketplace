import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { RatingText } from "@/components/item-card"
import { SizePicker } from "@/components/size-picker"
import { days, itemHref, rateLabel } from "@/lib/format"
import { getItems } from "@/lib/server"

type Props = { params: Promise<{ handle: string }>; searchParams: Promise<{ from?: string }> }

async function find({ params, searchParams }: Props) {
  const [{ handle }, { from }] = await Promise.all([params, searchParams])
  const sellers = (await getItems()).filter((i) => i.handle === decodeURIComponent(handle))
  const item = sellers.find((i) => i.workshop.handle === from) ?? sellers[0]
  return { item, others: sellers.filter((i) => i !== item) }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { item } = await find(props)
  return item ? { title: item.title, description: item.description ?? undefined } : {}
}

export default async function ItemPage(props: Props) {
  const { item, others } = await find(props)
  if (!item) notFound()
  const specs = [["Material", item.material], ["Section", item.gauge], ["Finish", item.finish]].filter(([, v]) => v)
  return (
    <SizePicker key={item.offer_id} item={item}>
      <div className="stack-sm">
        <h1>{item.title}</h1>
        <p className="total">{rateLabel(item.pricing)}</p>
        {item.description && <p>{item.description}</p>}
      </div>
      <dl className="specs">
        {specs.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}
        <dt>Time</dt><dd>{days(item.lead_time_days)} after we confirm your order</dd>
        <dt>Made by</dt><dd><Link href={`/workshops/${item.workshop.handle}`}>{item.workshop.name}</Link> <RatingText rating={item.rating} /></dd>
      </dl>
      {others.length > 0 && (
        <p>Also made by {others.map((o, i) => (
          <span key={o.offer_id}>{i > 0 && ", "}<Link href={itemHref(o.handle, o.workshop.handle)}>{o.workshop.name}</Link> ({rateLabel(o.pricing)})</span>
        ))}</p>
      )}
    </SizePicker>
  )
}
