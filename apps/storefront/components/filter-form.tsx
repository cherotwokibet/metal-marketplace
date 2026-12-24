"use client"
import Form from "next/form"
import Link from "next/link"
import { Icon } from "./icons"
import { type Filters, READY, SORTS } from "@/lib/filters"

type Props = { filters: Filters; materials: string[] }

/** Works as a plain form without JavaScript. With it, a choice takes effect at once. */
export function FilterForm({ filters: f, materials }: Props) {
  const active = [f.material, f.ready].filter(Boolean).length
  const pick = (name: "material" | "ready", legend: string, any: string, options: readonly (readonly [string, string])[]) => (
    <fieldset className="pick">
      <legend>{legend}</legend>
      {[["", any] as const, ...options].map(([value, label]) => (
        <label key={value}><input type="radio" name={name} value={value} defaultChecked={(f[name] ?? "") === value} />{label}</label>
      ))}
    </fieldset>
  )
  return (
    <Form action="/items" className="filters" onChange={(e) => { if ((e.target as unknown as HTMLElement).id !== "show-filters") e.currentTarget.requestSubmit() }}>
      {f.q && <input type="hidden" name="q" value={f.q} />}
      {f.category && <input type="hidden" name="category" value={f.category} />}
      <div className="field">
        <label htmlFor="sort">Sort by</label>
        <select id="sort" name="sort" defaultValue={f.sort ?? ""}>{SORTS.map(([v, l]) => <option key={v} value={v}>{!v && f.q ? "Best match" : l}</option>)}</select>
      </div>
      <div className="filter-box">
        <input type="checkbox" id="show-filters" className="sr" />
        <label htmlFor="show-filters" className="filter-toggle"><Icon name="filter" size={20} />Filters{active > 0 && ` (${active})`}</label>
        <div className="filter-body">
          {pick("ready", "Ready in", "Any time", READY)}
          {materials.length > 1 && pick("material", "Material", "Any material", materials.map((m) => [m, m] as const))}
          {(active > 0 || f.q) && <Link href="/items">Clear all</Link>}
        </div>
      </div>
      <noscript><button className="btn plain">Show items</button></noscript>
    </Form>
  )
}
