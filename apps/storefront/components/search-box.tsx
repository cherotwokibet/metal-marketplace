"use client"
import Form from "next/form"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { type KeyboardEvent, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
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

/** What to offer before anything is typed. */
const browse = (items: SearchItem[]): Row[] => categoriesOf(items).map((c) => {
  const own = items.filter((i) => i.categories.some((x) => x.handle === c.handle))
  return { href: `/items?category=${c.handle}`, name: c.name, note: `From ${kes(Math.min(...own.map((i) => fromPrice(i.pricing))))}`, picture: own.find((i) => i.thumbnail)?.thumbnail, icon: kindIcon(c.handle) }
})

function suggest(items: SearchItem[], q: string, most: number): Row[] {
  const r = search(items, q)
  if (!r.items.length && !r.jobs.length && !r.pages.length) return []
  const found = new Set(r.items.map((h) => h.item))
  const typed = q.trim().toLowerCase()
  const kinds = typed.length > 1 ? categoriesOf(items.filter((i) => found.has(i))).filter((c) => c.name.toLowerCase().split(" ").some((w) => w.startsWith(typed))).slice(0, 1) : []
  return [
    ...r.items.slice(0, most).map(({ item, price }): Row => {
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

const PHONE = "(max-width: 47.99rem)"
/** Set while the page has the phone's search screen on it. */
let openSheet: ((q: string) => void) | null = null

type Props = { id: string; big?: boolean; start?: string; /** Fills the phone's search screen, and closes it. */ onDone?: () => void }

/**
 * The search box and its answers. Without JavaScript it is a plain form that opens the results page.
 * On a phone a tap opens `SearchSheet` instead, because the keyboard leaves no room for answers inside the page.
 */
export function SearchBox({ id, big, start = "", onDone }: Props) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const sheet = !!onDone
  const [q, setQ] = useState(start)
  const [items, setItems] = useState<SearchItem[] | null>(null)
  const [open, setOpen] = useState(sheet)
  const [active, setActive] = useState(-1)
  const text = q.trim()
  const rows = useMemo(() => (!items ? [] : text ? suggest(items, text, sheet ? 6 : 4) : sheet ? browse(items) : []), [items, text, sheet])
  const all = `/items?q=${encodeURIComponent(text)}`
  const showing = open && (sheet || (!!items && !!text))
  const last = text ? rows.length : rows.length - 1
  const close = () => { setOpen(sheet); setActive(-1); onDone?.() }
  const load = () => { if (!items) loadItems().then(setItems).catch(() => { /* the form still works */ }) }
  // Once, as the search screen opens.
  useEffect(() => { if (sheet) load() }, [])

  const opensSheet = () => !sheet && !!openSheet && window.matchMedia(PHONE).matches

  function keys(e: KeyboardEvent) {
    // Left alone, browsers empty a search field on Escape before they close anything.
    if (e.key === "Escape" && showing) { e.preventDefault(); close(); return }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && (text || sheet)) {
      e.preventDefault()
      setOpen(true)
      // One past either end goes back to the text box.
      const next = active + (e.key === "ArrowDown" ? 1 : -1)
      setActive(next > last ? -1 : next < -1 ? last : next)
    }
    if (e.key === "Enter" && showing && active >= 0) {
      e.preventDefault()
      router.push(active < rows.length ? rows[active].href : all)
      input.current?.blur()
      close()
    }
  }

  return (
    <div className={`search-box${big ? " big" : ""}`} onKeyDown={keys}
      onBlur={(e) => { if (!sheet && !e.currentTarget.contains(e.relatedTarget)) close() }}>
      <Form role="search" action="/items" className="search" onSubmit={(e) => { if (!text) { e.preventDefault(); return } input.current?.blur(); close() }}>
        {sheet && <button type="button" className="search-back" aria-label="Close search" onClick={close}><Icon name="left" /></button>}
        <label htmlFor={id} className="sr">Search the shop</label>
        <input ref={input} id={id} name="q" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={200}
          placeholder={big || sheet ? "Try “gate 12 x 7 ft”" : "Search gates, grills, railings…"}
          role="combobox" aria-autocomplete="list" aria-expanded={showing} aria-controls={`${id}-list`} aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
          // Without this the page would move to show this box, just before the search screen covers it.
          onMouseDown={(e) => { if (opensSheet()) e.preventDefault() }}
          onClick={() => { if (opensSheet()) openSheet!(q) }}
          value={q} onFocus={() => { setOpen(true); load() }} onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1) }} />
        {q && <button type="button" className="search-clear" aria-label="Clear" onMouseDown={(e) => e.preventDefault()}
          onClick={() => { setQ(""); setActive(-1); if (opensSheet()) openSheet!(""); else input.current?.focus() }}><Icon name="close" size={20} /></button>}
        <button className="search-go" aria-label="Search"><Icon name="search" /></button>
      </Form>
      <div id={`${id}-list`} role="listbox" aria-label="Suggestions" className="suggestions" hidden={!showing} onMouseDown={(e) => e.preventDefault()}>
        {showing && <>
          {rows.map((r, n) => (
            <Link key={r.href} href={r.href} id={`${id}-${n}`} role="option" aria-selected={n === active} tabIndex={-1} prefetch={false} onClick={close}>
              {r.picture ? <img src={r.picture} alt="" width={56} height={42} /> : <span className="sg-icon"><Icon name={r.icon} /></span>}
              <span className="sg-text"><strong>{r.name}</strong><span>{r.note}</span></span>
            </Link>
          ))}
          {text && <Link href={rows.length || !items ? all : "/quote"} id={`${id}-${rows.length}`} role="option" aria-selected={active === rows.length} tabIndex={-1} prefetch={false} onClick={close} className="sg-all">
            {rows.length || !items ? <>See all results for “{text}”</> : <>Nothing found for “{text}”. Ask workshops to make it</>}<Icon name="right" size={18} />
          </Link>}
        </>}
      </div>
      <span role="status" className="sr">{showing && text && items ? (rows.length ? `${rows.length} suggestions` : "Nothing found") : ""}</span>
    </div>
  )
}

/** Search on a phone: the box at the top, the answers under it, and nothing else. It fits the space the keyboard leaves. */
function SearchSheet() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [start, setStart] = useState<string | null>(null)
  const shown = start !== null

  useEffect(() => {
    openSheet = (q) => {
      const d = dialog.current
      if (!d || d.open) return
      // Drawn at once, so the box takes the cursor during the tap. Phones only open the keyboard then.
      flushSync(() => setStart(q))
      d.showModal()
      const box = d.querySelector("input")
      box?.focus()
      box?.setSelectionRange(q.length, q.length)
    }
    return () => { openSheet = null }
  }, [])
  useEffect(() => {
    const seen = window.visualViewport
    if (!shown || !seen) return
    // The keyboard shrinks only what is seen, not the page, so CSS alone can't tell how much room is left.
    const fit = () => {
      dialog.current?.style.setProperty("top", `${seen.offsetTop}px`)
      dialog.current?.style.setProperty("height", `${seen.height}px`)
    }
    fit()
    seen.addEventListener("resize", fit)
    seen.addEventListener("scroll", fit)
    return () => { seen.removeEventListener("resize", fit); seen.removeEventListener("scroll", fit) }
  }, [shown])

  // The phone's back button closes a dialog too, and lands in onClose.
  return (
    <dialog ref={dialog} className="search-sheet" aria-label="Search" onClose={() => setStart(null)}>
      {shown && <SearchBox id="sheet-q" start={start} onDone={() => dialog.current?.close()} />}
    </dialog>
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
  return <><div className={path === "/" ? `search-slot home${away ? " on" : ""}` : "search-slot"}><SearchBox key={`${path}${start}`} id="q" start={start} /></div><SearchSheet /></>
}
export const HeaderSearch = () => <Suspense fallback={<div className="search-slot" />}><Placed /></Suspense>
