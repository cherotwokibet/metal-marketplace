import { invalid } from "./errors"

const SHORT = new Set(["maps.app.goo.gl", "goo.gl"])
const GOOGLE = /^(www\.|maps\.)?google\.(com|co\.ke)$/
const LOST = "We couldn't open that link. Move the map to the place instead."

/**
 * Finds where one of Google's short links leads, because the link itself holds no numbers and a browser may not look.
 * It only ever asks the two short-link hosts, and reads the answer's address without opening it, so nobody can use it to reach other places.
 */
export async function expandPlaceLink(link: string, get: typeof fetch = fetch): Promise<string> {
  let at = new URL(link)
  for (let hop = 0; hop < 4; hop++) {
    if (at.protocol !== "https:" || !SHORT.has(at.hostname)) break
    const res = await get(at.href, { redirect: "manual", signal: AbortSignal.timeout(8000) }).catch(() => null)
    const next = res?.headers.get("location")
    void res?.body?.cancel()
    if (!next || !URL.canParse(next, at.href)) break
    at = new URL(next, at.href)
    // Some visitors are first sent to a page about cookies, which carries the real address with it.
    const behind = at.hostname === "consent.google.com" ? at.searchParams.get("continue") : null
    if (behind && URL.canParse(behind)) at = new URL(behind)
    if (GOOGLE.test(at.hostname)) return at.href
  }
  throw invalid(LOST)
}
