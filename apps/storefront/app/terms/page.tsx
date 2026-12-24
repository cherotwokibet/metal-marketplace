import type { Metadata } from "next"
import Link from "next/link"
import { DraftNote } from "@/components/draft-note"

export const metadata: Metadata = { title: "Terms" }

export default function Terms() {
  return (
    <article className="prose narrow">
      <h1>Terms</h1>
      <DraftNote />
      <h2>Who you buy from</h2>
      <p>Each item is made and sold by the workshop named on it. We run the shop, check the workshops, confirm orders and help when something goes wrong.</p>
      <h2>Ordering</h2>
      <p>An order starts when we call you and confirm it. You can cancel it yourself until then. After that, call us: made-to-size work can't be cancelled once cutting has started.</p>
      <h2>Prices and payment</h2>
      <p>Prices are in Kenya shillings. You pay on collection or delivery. Orders sent to other towns are paid in full before they go. Custom jobs need a deposit before work starts.</p>
      <h2>Your code</h2>
      <p>The 6-digit code proves you have the item. Give it only when you've checked the item and it's in your hands.</p>
      <h2>Sizes</h2>
      <p>The workshop makes what you confirm on the call, so check your measurements first.</p>
      <h2>Your own design</h2>
      <p>For custom jobs, and when you send your own instructions or pictures, the workshop writes a job sheet with the design, materials, price and date. Work starts only when you agree to it. Later changes need a new job sheet that you both agree to.</p>
      <p>Send only pictures and videos you are allowed to share. They show the style you want.</p>
      <h2>Installation and other work</h2>
      <p>The workshop that made your item can install it, take out the old one or come back for repairs. You see the price first, and nothing is booked at a price you haven't agreed to. Pay the workshop after the work is done. The warranty starts again on the day they install it.</p>
      <h2>Warranty and problems</h2>
      <p>Workmanship is covered for at least 30 days. See <Link href="/refunds">problems and refunds</Link>.</p>
    </article>
  )
}
