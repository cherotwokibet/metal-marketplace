import Link from "next/link"
import { JOBS } from "@/lib/samples"
import { Icon } from "./icons"

export function JobTiles() {
  return (
    <div className="stack-sm">
      <ul className="jobs">
        {JOBS.map((j) => (
          <li key={j.job}><Link href={`/quote?job=${j.job}`} className="tile">
            <img src={`/samples/${j.job}.jpg`} alt="" loading="lazy" width={800} height={600} />
            <span className="tile-text"><strong>{j.name}</strong><span>{j.note}</span></span>
            <span className="tile-go"><Icon name="right" size={20} /></span>
          </Link></li>
        ))}
      </ul>
      <p className="small">These are sample pictures, not photos of finished jobs.</p>
    </div>
  )
}
