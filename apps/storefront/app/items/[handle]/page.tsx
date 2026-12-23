import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { RatingText } from "@/components/item-card"
import { SizePicker } from "@/components/size-picker"
import { days, rateLabel } from "@/lib/format"
import { getItems } from "@/lib/server"

type Props = { params: Promise<{ handle: string }> }

const find = async (params: Props["params"]) => {
  const { handle } = await params
  return (await getItems()).find((i) => i.handle === decodeURIComponent(handle))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await find(params)
  return item ? { title: item.title, description: item.description ?? undefined } : {}
}

export default async function ItemPage({ params }: Props) {
  const item = await find(params)
  if (!item) notFound()
  const specs = [["Material", item.material], ["Section", item.gauge], ["Finish", item.finish]].filter(([, v]) => v)
  return (
    <SizePicker item={item}>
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
    </SizePicker>
  )
}
