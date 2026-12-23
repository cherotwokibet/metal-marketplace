import type { Metadata } from "next"
import { QuoteForm } from "@/components/quote-form"
import { getItems, getWorkshops, isSignedIn } from "@/lib/server"
import { categoriesOf } from "@/lib/categories"

export const metadata: Metadata = { title: "Get quotes for a custom job" }

export default async function QuotePage() {
  const [items, workshops, signedIn] = await Promise.all([getItems(), getWorkshops(), isSignedIn()])
  const names = new Map(categoriesOf(items).map((c) => [c.handle, c.name]))
  // Only trades some workshop does, so no request goes to nobody.
  const handles = [...new Set(workshops.flatMap((w) => w.categories))]
  const categories = handles.map((handle) => ({ handle, name: names.get(handle) ?? handle.replace(/-/g, " ") }))
  return <QuoteForm categories={categories} signedIn={signedIn} />
}
