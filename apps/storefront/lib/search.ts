import { estimate, fromPrice, kes } from "./format"
import { JOBS } from "./samples"
import type { Item } from "./types"

/**
 * Search that reads what a buyer means: "burglar proof 4x4 ft under 6k", "madirisha", "curtan rod 3m".
 * It is plain code with no outside service. The suggestions run it on the phone, and the results page on the server.
 */
export type SearchItem = Omit<Item, "images" | "videos" | "rating" | "services">
export type Size = { w: number | null; h: number | null; label: string }
/** `price` is for the size in the search. It is null when the search has no size, or not enough of one. */
export type Hit<T> = { item: T; price: number | null }
export type Page = { href: string; name: string; note: string }
export type Results<T> = {
  items: Hit<T>[]; jobs: (typeof JOBS)[number][]; pages: Page[]
  size: Size | null; budget: number | null; days: number | null; sort: Sort | null
  /** Spelling we changed, as typed and as read. */
  corrected: [string, string][]
  /** "words": no item matches every word. "limits": none fits the size, budget or time. The items are then the closest ones. */
  closest: "words" | "limits" | null
  /** Words that none of the items shown have. */
  missing: string[]
}
type Sort = "price" | "soonest" | "rating"

/** Words people use here, in English and Swahili, and the shop's own word for each. Longer phrases win. */
const MEANINGS: [string, string][] = [
  ["dirisha, madirisha", "window"],
  ["mlango, milango", "door"],
  ["lango, malango, geti, mageti, driveway, compound entrance", "gate"],
  ["burglar proof, burglar proofing, burglar bar, burglar, security bar, window guard, window bar, grille, grili", "grill"],
  ["pazia, mapazia", "curtain"],
  ["curtain pole, curtain rail, curtain holder, curtain hanger", "curtain-rod"],
  ["pole", "rod"],
  ["handrail, banister, bannister, balustrade, guard rail, rail, reli", "railing"],
  ["veranda, verandah, porch", "balcony railing"],
  ["stair, staircase, stairway, step, ngazi", "stair staircase"],
  ["rafu", "shelf"],
  ["shelf holder, shelf support", "bracket"],
  ["chuma, metal, iron", "steel"],
  ["tangi, tanki", "tank"],
  ["tank tower, tank raiser", "tank stand"],
  ["car shade, car shed, car park, parking shade, parking, garage, gari", "carport"],
  ["paa, roofing", "roof"],
  ["security, secure, usalama, thief, thieves", "security grill door gate"],
  ["inox", "stainless"],
]
const stem = (w: string) => (w.length < 4 ? w : w.replace(/ies$/, "y").replace(/(ss|x|ch|sh)es$/, "$1").replace(/([^s])s$/, "$1"))
/** Words that say nothing about the item. */
const STOP = new Set(("a an the for of my your our with and or in on at to from i we me want need looking look find show get some any please buy order sell price cost how much "
  + "made make size custom new is are do you have something stop near good nice strong modern beautiful quality small big large kubwa ndogo nzuri "
  + "house home room bedroom kitchen bathroom toilet sitting living office compound "
  + "eldoret kenya langas huruma kapsoya pioneer annex kapseret "
  + "ya wa la za cha vya kwa na nataka natafuta ninataka bei gani ngapi yangu nyumba").split(" ").map((w) => stem(w)))

const PAGES: (Page & { words: string })[] = [
  { href: "/orders", name: "My orders", note: "See where your order is", words: "order track tracking status delivered late code" },
  { href: "/orders", name: "Installation and repairs", note: "Add it when you order, or ask from your order", words: "repair install installation installer repaint repainting servicing maintenance" },
  { href: "/refunds", name: "Problems and refunds", note: "When something goes wrong", words: "refund return problem complaint cancel broken damaged warranty guarantee" },
  { href: "/#paying", name: "Paying and delivery", note: "When you pay, and how it reaches you", words: "pay payment paying mpesa pesa cash till deposit instalment delivery deliver transport courier pickup collect" },
  { href: "/workshops", name: "Our workshops", note: "Who makes it, checked by us", words: "workshop fundi mafundi welder welding fabricator jua kali" },
]

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/m-pesa/g, "mpesa")
const wordsOf = (s: string) => plain(s).split(/[^a-z0-9.]+/).map((w) => stem(w.replace(/^\.+|\.+$/g, ""))).filter(Boolean)

const PHRASES = new Map(MEANINGS.flatMap(([said, means]) => said.split(", ").map((p) => [wordsOf(p).join(" "), means.split(" ").map((m) => m.split("-"))] as const)))
const LONGEST = Math.max(...[...PHRASES.keys()].map((p) => p.split(" ").length))

const MM = { mm: 1, cm: 10, m: 1000, ft: 304.8, in: 25.4 }
type Unit = keyof typeof MM
const N = "(\\d+(?:\\.\\d+)?)"
const U = "(mm|cm|metres?|meters?|mtrs?|mita|m|feet|foot|ft|futi|inch(?:es)?|in|'|\")(?![a-wyz]|x[a-z])"
const PAIR = new RegExp(`${N}\\s*(?:${U})?\\s*(?:x|×|\\*|by|kwa)\\s*${N}(?:\\s*${U})?`)
const SINGLE = new RegExp(`${N}\\s*${U}(?:\\s*(high|tall|height))?`, "g")
const LIMIT = "(?:under|below|less than|not more than|up to|upto|within|maximum|max|chini ya|budget of|budget)"
const MONEY = "(?:kshs?|kes|shs?|sh)\\.?"
const NOT_LENGTH = `(?![\\d.]|\\s*${U}|\\s*(?:days?|weeks?))`
const BUDGETS = [
  new RegExp(`\\b${LIMIT}\\s*(?:${MONEY}\\s*)?${N}\\s*(k\\b)?${NOT_LENGTH}(?:\\s*(?:${MONEY}|bob|shillings?))?`),
  new RegExp(`\\b${MONEY}\\s*${N}\\s*(k\\b)?`),
  new RegExp(`\\b${N}\\s*(k\\b)?\\s*(?:${MONEY}(?![a-z])|bob\\b|shillings?\\b)`),
  new RegExp(`\\b${N}(k)\\b`),
]
const TIME = new RegExp(`\\b(?:(?:within|in|under|less than)\\s+)?${N}\\s*(day|week)s?\\b`)
const SORTS: [RegExp, Sort][] = [
  [/\b(cheap(er|est)?|affordable|low(est)? price|bei nafuu|nafuu|rahisi)\b/, "price"],
  [/\b(urgent(ly)?|fast(est)?|quick(ly)?|soon(est)?|today|tomorrow|haraka|leo|ready made|in stock)\b/, "soonest"],
  [/\b(best( rated)?|top( rated)?|bora)\b/, "rating"],
]

const unitOf = (u: string): Unit => (u === "'" || /^f/.test(u) ? "ft" : u === '"' || /^in/.test(u) ? "in" : u === "mm" || u === "cm" ? u : "m")
/** Without a unit, 4 x 4 is feet, 120 x 120 is centimetres and 1200 x 1200 is millimetres. The page shows how we read it. */
const guess = (n: number): Unit => (n <= 20 ? "ft" : n < 600 ? "cm" : "mm")

function readSize(text: string): { size: Size; rest: string } | null {
  const p = PAIR.exec(text)
  if (p) {
    const a = Number(p[1]), b = Number(p[3])
    const ua = p[2] ? unitOf(p[2]) : p[4] ? unitOf(p[4]) : guess(Math.max(a, b))
    const ub = p[4] ? unitOf(p[4]) : ua
    const w = Math.round(a * MM[ua]), h = Math.round(b * MM[ub])
    if (w && h) return { size: { w, h, label: ua === ub ? `${a} × ${b} ${ub}` : `${a} ${ua} × ${b} ${ub}` }, rest: text.replace(p[0], " ") }
  }
  for (const s of text.matchAll(SINGLE)) {
    const u = unitOf(s[2]), mm = Math.round(Number(s[1]) * MM[u])
    // Smaller ones are the thickness of the steel, such as "10 mm square bar".
    if (mm >= 300) return { size: { w: s[3] ? null : mm, h: s[3] ? mm : null, label: `${s[1]} ${u}${s[3] ? " high" : ""}` }, rest: text.replace(s[0], " ") }
  }
  return null
}

/** Letters to change, add, drop or swap to turn one word into the other. */
function distance(a: string, b: string) {
  let before: number[] = [], last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + Number(a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1)
    }
    before = last
    last = row
  }
  return last[b.length]
}

/** A word the buyer typed. It is met when all the words in one of the choices are found. */
type Term = { said: string; choices: string[][]; prefix?: boolean }
type Field = { words: string[]; weight: number }

const itemFields = (i: SearchItem, trade: Set<string>): Field[] => [
  { words: wordsOf(i.title), weight: 10 },
  { words: i.categories.flatMap((c) => wordsOf(c.handle)), weight: 8 },
  { words: i.categories.flatMap((c) => wordsOf(c.name)), weight: 3 },
  { words: wordsOf(i.material ?? ""), weight: 4 },
  { words: wordsOf(i.finish ?? ""), weight: 3 },
  // A name like "Gates and Grills" must not make everything that workshop sells a gate.
  { words: wordsOf(i.workshop.name).filter((w) => !trade.has(w)), weight: 3 },
  { words: wordsOf([i.description, i.gauge].join(" ")), weight: 2 },
]
const jobFields = (j: (typeof JOBS)[number]): Field[] => [{ words: wordsOf(j.name), weight: 10 }, { words: wordsOf(`${j.note} ${j.tell}`), weight: 2 }]

function score(fields: Field[], term: Term) {
  // The description counts only when nothing better matches, so a long one gains nothing.
  const one = (word: string) => fields.reduce((sum, f) => sum && f.weight < 3 ? sum
    : sum + (f.words.includes(word) ? f.weight : term.prefix && f.words.some((w) => w.startsWith(word)) ? f.weight * 0.7 : 0), 0)
  // The first choice is the closest meaning, so the later ones count for less.
  return Math.max(...term.choices.map((c, n) => { const s = c.map(one); return s.every(Boolean) ? Math.min(...s) * (n ? 0.4 : 1) : 0 }))
}

/** Matches every term, or some of them in the name or kind of item. */
function rate(fields: Field[], terms: Term[], least = 5) {
  const scores = terms.map((t) => score(fields, t))
  const met = scores.filter(Boolean).length
  // Between equals, the plainer name wins: "curtain rod" before "double curtain rod".
  const plainer = 1 / fields[0].words.length
  return { all: met === terms.length, near: met * 2 >= terms.length && Math.max(0, ...scores) >= least, met, total: scores.reduce((a, b) => a + b, plainer) }
}

function readTerms(words: string[], known: Map<string, number>) {
  const corrected: [string, string][] = []
  const terms: Term[] = []
  for (let i = 0; i < words.length;) {
    let size = Math.min(LONGEST, words.length - i)
    while (size && !PHRASES.has(words.slice(i, i + size).join(" "))) size--
    if (size) {
      const said = words.slice(i, i + size)
      const means = PHRASES.get(said.join(" "))!
      // A word the shop also uses itself keeps its own meaning first.
      terms.push({ said: said.join(" "), choices: size === 1 && known.has(said[0]) && !means.some((m) => m[0] === said[0]) ? [said, ...means] : means })
      i += size
      continue
    }
    const w = words[i++]
    if (STOP.has(w)) continue
    const all = [...known.keys()]
    if (known.has(w) || (w.length > 1 && all.some((k) => k.startsWith(w)))) { terms.push({ said: w, choices: [[w]], prefix: !known.has(w) }); continue }
    if (/^[\d.]+$/.test(w)) continue
    const started = w.length > 2 ? [...PHRASES.keys()].find((p) => p.startsWith(w)) : undefined
    if (started) { terms.push({ said: w, choices: PHRASES.get(started)! }); continue }
    const cut = Array.from({ length: Math.max(0, w.length - 5) }, (_, n) => n + 3).find((n) => known.has(stem(w.slice(0, n))) && known.has(w.slice(n)))
    if (cut) { terms.push({ said: w, choices: [[stem(w.slice(0, cut))]] }, { said: w, choices: [[w.slice(cut)]] }); continue }

    const allowed = w.length < 3 ? 0 : w.length < 8 ? 1 : 2
    const near = [...all, ...[...PHRASES.keys()].filter((p) => !p.includes(" "))]
      .filter((k) => k.length > 3 && k[0] === w[0] && Math.abs(k.length - w.length) <= allowed)
      .map((k) => ({ k, d: distance(w, k), weight: known.get(k) ?? 8 }))
      // A three-letter word is close to too many others, so it may only be missing a letter of a name.
      .filter((c) => c.d <= allowed && (w.length > 3 || (c.k.length > 3 && c.weight >= 8)))
      .sort((a, b) => a.d - b.d || b.weight - a.weight)[0]
    if (near) corrected.push([w, near.k])
    terms.push({ said: w, choices: near ? PHRASES.get(near.k) ?? [[near.k]] : [[w]] })
  }
  return { terms, corrected }
}

/** Whether the item can be made at this size, and what it would cost. */
function fit(i: SearchItem, size: Size): { ok: boolean; price: number | null; sure: boolean } {
  const p = i.pricing
  if (p.mode === "fixed") {
    const own = readSize(plain(`${i.title}. ${i.description ?? ""}`).replace(/×/g, "x"))?.size
    if (!own) return { ok: true, price: null, sure: false }
    // 4 ft is 1219 mm, and workshops sell it as 1200.
    const same = (a: number | null, b: number | null) => !a || !b || Math.abs(a - b) <= b * 0.025
    const ok = same(size.w, own.w) && same(size.h, own.h)
    return { ok, price: ok ? p.rate : null, sure: true }
  }
  const outside = (v: number | null, min: number | null, max: number | null) => !!v && ((!!min && v < min) || (!!max && v > max))
  if (outside(size.w, p.min_width_mm, p.max_width_mm) || (p.mode === "per_sqft" && outside(size.h, p.min_height_mm, p.max_height_mm))) return { ok: false, price: null, sure: true }
  const e = estimate(p, size.w, size.h)
  return { ok: true, price: "price" in e ? e.price : null, sure: p.mode === "per_sqft" || !size.h }
}

export function search<T extends SearchItem>(items: T[], query: string): Results<T> {
  let text = plain(query.slice(0, 200)).replace(/(\d),(?=\d{3}\b)/g, "$1")
  const take = (r: RegExp) => { const m = r.exec(text); if (m) text = text.replace(m[0], " "); return m }

  const sized = readSize(text)
  if (sized) text = sized.rest
  const time = take(TIME)
  const days = time ? Math.ceil(Number(time[1]) * (time[2] === "week" ? 7 : 1)) : null
  const money = BUDGETS.reduce<RegExpExecArray | null>((found, r) => found ?? take(r), null)
  const budget = money && Number(money[1]) > 0 ? Math.round(Number(money[1]) * (money[2] ? 1000 : 1)) : null
  const sort = SORTS.find(([r]) => take(r))?.[1] ?? null

  const trade = new Set(items.flatMap((i) => wordsOf([i.title, ...i.categories.map((c) => c.name)].join(" "))))
  const shelf = items.map((item) => ({ item, fields: itemFields(item, trade) }))
  const jobs = JOBS.map((job) => ({ job, fields: jobFields(job) }))
  const known = new Map<string, number>()
  for (const { fields } of [...shelf, ...jobs]) for (const f of fields) for (const w of f.words) known.set(w, Math.max(known.get(w) ?? 0, f.weight))
  for (const p of PAGES) for (const w of wordsOf(p.words)) if (!known.has(w)) known.set(w, 1)

  const words = wordsOf(text)
  const { terms, corrected } = readTerms(words, known)
  const asked = terms.length ? terms.map((t) => t.choices[0]) : words.map((w) => [w])
  const pages = PAGES.filter((p) => {
    const own = wordsOf(p.words)
    const has = (c: string[]) => own.includes(c[0])
    return asked.length > 0 && (terms.length ? asked.every(has) : asked.some(has))
  }).map(({ words: _, ...p }) => p)

  const size = sized?.size ?? null
  const base = { size, budget, days, sort, corrected, pages }
  if (!terms.length && !size && !budget && !days && !sort) return { ...base, items: [], jobs: [], closest: null, missing: [] }

  const rated = shelf.map(({ item, fields }) => ({ item, fields, ...rate(fields, terms), ...(size ? fit(item, size) : { ok: true, price: null, sure: false }) }))
  const ratedJobs = terms.length ? jobs.map(({ job, fields }) => ({ job, ...rate(fields, terms, 4) })) : []
  const exact = rated.filter((r) => r.all)
  const found = exact.length ? exact : rated.filter((r) => r.near)
  const inLimits = found.filter((r) => r.ok && (terms.length || !size || r.sure) && (!budget || (r.price ?? fromPrice(r.item.pricing)) <= budget) && (days === null || r.item.lead_time_days <= days))
  const shown = inLimits.length ? inLimits : found

  const cost = (r: (typeof shown)[number]) => r.price ?? fromPrice(r.item.pricing)
  shown.sort((a, b) =>
    (sort === "price" ? cost(a) - cost(b) : sort === "soonest" ? a.item.lead_time_days - b.item.lead_time_days : 0)
    || b.met - a.met || Number(b.sure) - Number(a.sure) || b.total - a.total)
  const missing = shown.length ? [...new Set(terms.filter((t) => !shown.some((r) => score(r.fields, t))).map((t) => t.said))] : []
  // "Repair my gate" is about a gate we show, and about a page.
  const helps = pages.length || !missing.length ? pages : PAGES.filter((p) => missing.some((m) => wordsOf(p.words).includes(m))).map(({ words: _, ...p }) => p)
  const fullJobs = ratedJobs.filter((j) => j.all)
  return {
    ...base,
    pages: helps,
    items: shown.map(({ item, price }) => ({ item, price })),
    jobs: (fullJobs.length || exact.length ? fullJobs : ratedJobs.filter((j) => j.near)).sort((a, b) => b.met - a.met || b.total - a.total).map((j) => j.job),
    closest: !shown.length ? null : !exact.length ? "words" : !inLimits.length ? "limits" : null,
    missing,
  }
}

/** How we read the search, so a buyer can see a wrong guess at once. */
export const readAs = (r: Pick<Results<SearchItem>, "size" | "budget" | "days" | "sort">): string[] => [
  r.size && `Size ${r.size.label}`,
  r.budget && `Up to ${kes(r.budget)}`,
  r.days !== null && `Ready in ${r.days} ${r.days === 1 ? "day" : "days"} or less`,
  r.sort && { price: "Lowest price first", soonest: "Ready soonest first", rating: "Best rated first" }[r.sort],
].filter((x): x is string => !!x)
