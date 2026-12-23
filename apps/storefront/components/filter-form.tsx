"use client"
import Form from "next/form"
import Link from "next/link"
import { type Filters, READY, SORTS } from "@/lib/filters"

type Props = { filters: Filters; categories: { handle: string; name: string }[]; materials: string[] }

/** Works as a plain form without JavaScript. With it, a choice takes effect at once. */
export function FilterForm({ filters: f, categories, materials }: Props) {
  const active = [f.category, f.material, f.ready].filter(Boolean).length
  const pick = (name: "category" | "material" | "ready", legend: string, any: string, options: readonly (readonly [string, string])[]) => (
    <fieldset className="pick">
      <legend>{legend}</legend>
      {[["", any] as const, ...options].map(([value, label]) => (
        <label key={value}><input type="radio" name={name} value={value} defaultChecked={(f[name] ?? "") === value} />{label}</label>
      ))}
    </fieldset>
  )
  return (
    <Form action="/items" className="filters" onChange={(e) => e.currentTarget.requestSubmit()}>
      {f.q && <input type="hidden" name="q" value={f.q} />}
      <div className="field">
        <label htmlFor="sort">Sort by</label>
        <select id="sort" name="sort" defaultValue={f.sort ?? ""}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <details open={active > 0 || undefined}>
        <summary>Filters{active > 0 && ` (${active})`}</summary>
        <div className="stack">
          {pick("category", "Kind", "All kinds", categories.map((c) => [c.handle, c.name] as const))}
          {pick("ready", "Ready in", "Any time", READY)}
          {materials.length > 1 && pick("material", "Material", "Any material", materials.map((m) => [m, m] as const))}
          {(active > 0 || f.q) && <Link href="/items">Clear all</Link>}
        </div>
      </details>
      <noscript><button className="btn plain">Show items</button></noscript>
    </Form>
  )
}
