export type CommonsPhoto = { url: string; credit: string }

const OPEN_LICENCE = /^(cc0|public domain|cc[ -]by(-sa)?[ -]\d)/i
const plain = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim()

type Answer = {
  query?: {
    normalized?: { from: string; to: string }[]
    pages?: Record<string, { title: string; imageinfo?: { url: string; thumburl?: string; extmetadata?: Record<string, { value?: string } | undefined> }[] }>
  }
}

/** Reads the answer of the Commons API. A photo without a clear open licence is left out. */
export function readCommons(answer: Answer): Map<string, CommonsPhoto> {
  const out = new Map<string, CommonsPhoto>()
  for (const page of Object.values(answer.query?.pages ?? {})) {
    const info = page.imageinfo?.[0]
    const licence = plain(info?.extmetadata?.LicenseShortName?.value ?? "")
    if (!info || !OPEN_LICENCE.test(licence)) continue
    const author = plain(info.extmetadata?.Artist?.value ?? "").slice(0, 80) || "unknown author"
    out.set(page.title.replace(/^File:/, ""), {
      url: info.thumburl ?? info.url, credit: `${author}, ${licence}, via Wikimedia Commons`,
    })
  }
  return out
}

/** Looks photos up by file name. Without internet it finds none, and the shop shows its drawings instead. */
export async function findCommonsPhotos(names: string[]): Promise<Map<string, CommonsPhoto>> {
  const params = new URLSearchParams({
    action: "query", format: "json", prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "960",
    titles: names.map((n) => `File:${n}`).join("|"),
  })
  try {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: { "User-Agent": "marketplace-demo-seed/1.0" }, signal: AbortSignal.timeout(20_000),
    })
    return res.ok ? readCommons((await res.json()) as Answer) : new Map()
  } catch {
    return new Map()
  }
}
