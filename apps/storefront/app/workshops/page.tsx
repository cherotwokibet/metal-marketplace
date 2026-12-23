import type { Metadata } from "next"
import { WorkshopCard } from "@/components/workshop-card"
import { getItems, getWorkshops } from "@/lib/server"

export const metadata: Metadata = { title: "Workshops" }

export default async function Workshops() {
  const [workshops, items] = await Promise.all([getWorkshops(), getItems()])
  return (
    <div className="stack">
      <div className="page-head"><h1>Workshops</h1>
      <p className="muted">We check each workshop's ID and visit it before it can sell here.</p></div>
      <ul className="shops">{workshops.map((w) => <li key={w.id}><WorkshopCard workshop={w} items={items.filter((i) => i.workshop.id === w.id)} /></li>)}</ul>
    </div>
  )
}
