import type { Metadata } from "next"
import Link from "next/link"
import { DraftNote } from "@/components/draft-note"

export const metadata: Metadata = { title: "Problems and refunds" }

export default function Refunds() {
  return (
    <article className="prose narrow">
      <h1>Problems and refunds</h1>
      <DraftNote />
      <h2>Check it first</h2>
      <p>Look the item over before you give your code. If the size or finish is wrong, don't give the code. Tell the rider or the workshop, then report it.</p>
      <h2>Report a problem</h2>
      <p>Open the order in <Link href="/orders">My orders</Link>, choose "Report a problem" and add photos. The workshop has 48 hours to reply, then we decide.</p>
      <h2>Repairs</h2>
      <p>If something breaks later, open the order and choose "Ask for a repair or other work". A repair is free during the warranty when the workshop's own work failed. If the workshop wants to charge, it must say why, and you can say no and report a problem.</p>
      <h2>What we can do</h2>
      <ul>
        <li>The workshop repairs or remakes the item at no cost.</li>
        <li>You get part of the price back.</li>
        <li>You return the item and get your money back.</li>
      </ul>
      <h2>What isn't covered</h2>
      <p>Made-to-size items that match the size you confirmed, normal wear, and damage after you received the item.</p>
    </article>
  )
}
