"use client"
import Form from "next/form"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { type KeyboardEvent, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { categoriesOf } from "@/lib/categories"
import { fromPrice, itemHref, kes } from "@/lib/format"
import { search, type SearchItem } from "@/lib/search"
import { Icon, kindIcon, type IconName } from "./icons"

let loading: Promise<SearchItem[]> | null = null
/** Fetched once, when someone first touches a search box. After that the suggestions need no network. */
function loadItems() {
  loading ??= fetch("/api/search-items").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then((d) => d.items)
  loading.catch(() => { loading = null })
  return loading
}

type Row = { href: string; name: string; note: string; picture?: string | null; icon: IconName }

function suggest(items: SearchItem[], q: string): Row[] {
  const r = search(items, q)
  if (!r.items.length && !r.jobs.length && !r.pages.length) return []
  const found = new Set(r.items.map((h) => h.item))
  const typed = q.trim().toLowerCase()
  const kinds = typed.length > 1 ? categoriesOf(items.filter((i) => found.has(i))).filter((c) => c.name.toLowerCase().split(" ").some((w) => w.startsWith(typed))).slice(0, 1) : []
  return [
    ...r.items.slice(0, 4).map(({ item, price }): Row => {
      const p = item.pricing
      const size = (p.mode !== "fixed" && r.size?.w ? `&w=${r.size.w}` : "") + (p.mode === "per_sqft" && r.size?.h ? `&h=${r.size.h}` : "")
      return {
        href: itemHref(item.handle, item.workshop.handle) + size, name: item.title, picture: item.thumbnail, icon: kindIcon(item.categories[0]?.handle),
        note: price && r.size ? `${kes(price)} for ${r.size.label}` : `${p.mode === "fixed" ? "" : "From "}${kes(fromPrice(p))}`,
      }
    }),
    ...kinds.map((c): Row => ({ href: `/items?category=${c.handle}`, name: `All ${c.name.toLowerCase()}`, note: "See the whole kind", icon: kindIcon(c.handle) })),
    ...r.jobs.slice(0, 2).map((j): Row => ({ href: `/quote?job=${j.job}`, name: j.name, note: "Made to order. Get prices from workshops.", picture: `/samples/${j.job}.jpg`, icon: "quote" })),
    ...r.pages.slice(0, 1).map((p): Row => ({ ...p, icon: "right" })),
  ]
}

/** Without JavaScript this is a plain form that opens the results page. */
export function SearchBox({ id, big, start = "" }: { id: string; big?: boolean; start?: string }) {
  const router = useRouter()
  const box = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  const [q, setQ] = useState(start)
  const [items, setItems] = useState<SearchItem[] | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const text = q.trim()
  const rows = useMemo(() => (items && text ? suggest(items, text) : []), [items, text])
  const all = `/items?q=${encodeURIComponent(text)}`
  const showing = open && !!items && !!text
  const close = () => { setOpen(false); setActive(-1) }

  function focus() {
    moved.current = false
    setOpen(true)
    if (!items) loadItems().then(setItems).catch(() => { /* the form still works */ })
  }
  // The keyboard covers half a phone. If it leaves no room for the answers, the page moves up once, when they first show.
  const answered = showing && rows.length > 0
  useEffect(() => {
    const seen = window.visualViewport
    if (!big || !answered || !seen || !box.current || moved.current || !window.matchMedia("(max-width: 47.99rem)").matches) return
    moved.current = true
    const { top, bottom } = box.current.getBoundingClientRect()
    const header = document.querySelector("header")?.offsetHeight ?? 0
    if (seen.offsetTop + seen.height - bottom < 240 && top > header + 16) window.scrollBy({ top: top - header - 16, behavior: "instant" })
  }, [big, answered])
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape" && showing) { e.preventDefault(); close(); return }
    const last = rows.length
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!text) return
      e.preventDefault()
      setOpen(true)
      // One past either end goes back to the text box.
      const next = active + (e.key === "ArrowDown" ? 1 : -1)
      setActive(next > last ? -1 : next < -1 ? last : next)
    }
    if (e.key === "Enter" && showing && active >= 0) {
      e.preventDefault()
      router.push(active < rows.length ? rows[active].href : all)
      close()
      e.currentTarget.querySelector("input")?.blur()
    }
  }

  return (
    <div ref={box} className={big ? "search-box big" : "search-box"} onKeyDown={keys}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close() }}>
      <Form role="search" action="/items" className="search" onSubmit={(e) => { if (!text) { e.preventDefault(); return } close(); (document.activeElement as HTMLElement | null)?.blur() }}>
        <label htmlFor={id} className="sr">Search the shop</label>
        <input id={id} name="q" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={200}
          placeholder={big ? "Try “gate 12 x 7 ft”" : "Search gates, grills, railings…"}
          role="combobox" aria-autocomplete="list" aria-expanded={showing} aria-controls={`${id}-list`} aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
          value={q} onFocus={focus} onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1) }} />
        <button aria-label="Search"><Icon name="search" /></button>
      </Form>
      <div id={`${id}-list`} role="listbox" aria-label="Suggestions" className="suggestions" hidden={!showing} onMouseDown={(e) => e.preventDefault()}>
        {showing && <>
          {rows.map((r, n) => (
            <Link key={r.href} href={r.href} id={`${id}-${n}`} role="option" aria-selected={n === active} tabIndex={-1} prefetch={false} onClick={close}>
              {r.picture ? <img src={r.picture} alt="" width={56} height={42} /> : <span className="sg-icon"><Icon name={r.icon} /></span>}
              <span className="sg-text"><strong>{r.name}</strong><span>{r.note}</span></span>
            </Link>
          ))}
          <Link href={rows.length ? all : "/quote"} id={`${id}-${rows.length}`} role="option" aria-selected={active === rows.length} tabIndex={-1} prefetch={false} onClick={close} className="sg-all">
            {rows.length ? <>See all results for “{text}”</> : <>Nothing found for “{text}”. Ask workshops to make it</>}<Icon name="right" size={18} />
          </Link>
        </>}
      </div>
      <span role="status" className="sr">{showing ? (rows.length ? `${rows.length} suggestions` : "Nothing found") : ""}</span>
    </div>
  )
}

function Placed() {
  const path = usePathname()
  const q = useSearchParams().get("q") ?? ""
  // The home page has its own, larger box. This one appears once that has scrolled away.
  const [away, setAway] = useState(false)
  useEffect(() => {
    const big = path === "/" ? document.getElementById("home-q") : null
    if (!big) { setAway(false); return }
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 200))
    seen.observe(big)
    return () => seen.disconnect()
  }, [path])
  const start = path === "/items" ? q : ""
  return <div className={path === "/" ? `search-slot home${away ? " on" : ""}` : "search-slot"}><SearchBox key={`${path}${start}`} id="q" start={start} /></div>
}
export const HeaderSearch = () => <Suspense fallback={<div className="search-slot" />}><Placed /></Suspense>
