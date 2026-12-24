import type { Metadata } from "next"
import { QuoteForm } from "@/components/quote-form"
import { getItems, getWorkshops, isSignedIn } from "@/lib/server"
import { JobTiles } from "@/components/job-tiles"
import { categoriesOf } from "@/lib/categories"
import { JOBS, WORK_NAMES } from "@/lib/samples"

export const metadata: Metadata = { title: "Get quotes for a custom job" }

type Props = { searchParams: Promise<{ job?: string }> }

export default async function QuotePage({ searchParams }: Props) {
  const { job } = await searchParams
  const [items, workshops, signedIn] = await Promise.all([getItems(), getWorkshops(), isSignedIn()])
  const names = new Map(categoriesOf(items).map((c) => [c.handle, c.name]))
  // Only trades some workshop does, so no request goes to nobody.
  const handles = [...new Set(workshops.flatMap((w) => w.categories))]
  const categories = handles.map((handle) => ({ handle, name: names.get(handle) ?? WORK_NAMES[handle] ?? handle.replace(/-/g, " ") }))
  const start = JOBS.find((j) => j.job === job)
  return (
    <div className="stack-xl">
      <QuoteForm key={job} categories={categories} signedIn={signedIn} start={start} />
      <section className="stack">
        <h2>{start ? "Or start from another job" : "Start from a common job"}</h2>
        <JobTiles />
      </section>
    </div>
  )
}
