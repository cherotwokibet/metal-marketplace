import type { Metadata } from "next"
import { Checkout } from "@/components/checkout"
import { getZones, isSignedIn } from "@/lib/server"

export const metadata: Metadata = { title: "Place your order" }

export default async function CheckoutPage() {
  const [zones, signedIn] = await Promise.all([getZones(), isSignedIn()])
  return <Checkout zones={zones} signedIn={signedIn} />
}
