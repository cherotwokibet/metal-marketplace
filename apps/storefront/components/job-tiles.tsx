import Link from "next/link"
import { JOBS } from "@/lib/samples"

export function JobTiles() {
  return (
    <div className="stack-sm">
      <ul className="jobs">
        {JOBS.map((j) => (
          <li key={j.job}><Link href={`/quote?job=${j.job}`}>
            <img src={`/samples/${j.job}.jpg`} alt="" loading="lazy" width={800} height={600} />
            <span className="job-text"><strong>{j.name}</strong><span>{j.note}</span></span>
          </Link></li>
        ))}
      </ul>
      <p className="small muted">These are sample pictures made on a computer, not photos of finished jobs.</p>
    </div>
  )
}
