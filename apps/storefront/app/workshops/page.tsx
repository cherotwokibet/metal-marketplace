import type { Metadata } from "next"
import Link from "next/link"
import { RatingText } from "@/components/item-card"
import { getWorkshops } from "@/lib/server"

export const metadata: Metadata = { title: "Workshops" }

export default async function Workshops() {
  const workshops = await getWorkshops()
  return (
    <div className="stack narrow">
      <h1>Workshops</h1>
      <p>We check each workshop's ID and visit it before it can sell here.</p>
      <ul className="panel rows">
        {workshops.map((w) => (
          <li key={w.id}>
            <Link href={`/workshops/${w.handle}`} className="fill stack-sm">
              <h3>{w.name}</h3>{w.address && <span className="muted">{w.address}</span>}{w.description && <p>{w.description}</p>}<RatingText rating={w.rating} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
