import Link from "next/link"

export default function NotFound() {
  return (
    <div className="stack narrow">
      <h1>We can't find that page</h1>
      <p>It may have been taken down, or the link may be cut short.</p>
      <div className="row"><Link href="/items" className="btn">See what's for sale</Link><Link href="/orders" className="btn plain">My orders</Link></div>
    </div>
  )
}
