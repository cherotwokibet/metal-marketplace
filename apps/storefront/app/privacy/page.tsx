import type { Metadata } from "next"
import { DraftNote } from "@/components/draft-note"

export const metadata: Metadata = { title: "Privacy" }

export default function Privacy() {
  return (
    <article className="prose narrow">
      <h1>Privacy</h1>
      <DraftNote />
      <p>This notice says what we keep about you and why. It follows Kenya's Data Protection Act, 2019.</p>
      <h2>What we keep</h2>
      <ul>
        <li>Your name and phone number.</li>
        <li>Your orders, quote requests, job sheets, messages, photos and videos. A video can hold the place where it was filmed.</li>
        <li>Your delivery address, and the pin if you put one on the map. We read your phone's location only when you press "Use my location".</li>
        <li>Payments you make, including the M-Pesa code. We never ask for your PIN.</li>
        <li>For workshop owners: ID number, KRA PIN and business documents. Documents are stored encrypted.</li>
      </ul>
      <h2>Who sees it</h2>
      <ul>
        <li>The workshop sees your name, phone and address after your order is confirmed. Our staff and that workshop can read the messages on your order. Workshops quoting on a job see the job and the address you typed, but not your phone number or your pin.</li>
        <li>The rider sees what they need to deliver.</li>
        <li>The companies that send our SMS and WhatsApp messages, and host our system, handle data for us.</li>
        <li>When you open the map, its pictures come from OpenStreetMap, which can see your internet address and the part of the map you look at.</li>
      </ul>
      <p>We don't sell your data.</p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete what we keep about you. We keep payment records for as long as tax law requires. You can also complain to the Office of the Data Protection Commissioner.</p>
      <h2>Cookies</h2>
      <p>We use one cookie, to keep you signed in. Your basket is saved on your own phone.</p>
    </article>
  )
}
