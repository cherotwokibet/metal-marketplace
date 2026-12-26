/** An exact spot on the map. Always both numbers, or no spot at all. */
export type Spot = { lat: number; lng: number }

/** Where a map opens before anyone has chosen a spot: Eldoret town centre. */
export const ELDORET: Spot = { lat: 0.5143, lng: 35.2698 }

/** The same limits as the server's, in packages/api/src/lib/schemas.ts. */
export const inKenya = ({ lat, lng }: Spot) => lat >= -5.5 && lat <= 5.5 && lng >= 33 && lng <= 42.5

export const spotOf = (p?: { lat?: number | null; lng?: number | null } | null): Spot | null =>
  typeof p?.lat === "number" && typeof p.lng === "number" ? { lat: p.lat, lng: p.lng } : null

/** Opens Google Maps, or its app, with the pin in place and directions one tap away. */
export const mapLink = ({ lat, lng }: Spot) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

const NUM = "([+-]?\\d{1,3}(?:\\.\\d+)?)"
const PAIR = `${NUM}\\s*,\\s*\\+?${NUM}`
// Best first. A Google link often holds two spots: the pin (!3d…!4d…) and the middle of the screen (@…), so the pin wins.
const SHAPES = [
  `!3d${NUM}!4d${NUM}`,
  `[?&](?:q|query|ll|destination|daddr|coordinate)=(?:loc:)?${PAIR}`,
  `[?&]mlat=${NUM}&mlon=${NUM}`,
  `/(?:search|place)/${PAIR}`,
  `geo:${PAIR}`,
  `#map=\\d+(?:\\.\\d+)?/${NUM}/${NUM}`,
  `@${PAIR}`,
  `^\\s*\\(?${PAIR}\\)?\\s*$`,
].map((s) => new RegExp(s))

const DEGREES = /(\d{1,2})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]\s*([NS])[\s,+]*(\d{1,3})°\s*(\d{1,2})['′]\s*(\d{1,2}(?:\.\d+)?)["″]\s*([EW])/

function decoded(text: string) {
  try { return decodeURIComponent(text) } catch { return text }
}

/** Finds the spot in what somebody pasted: a map link, a message with a link in it, or two numbers. */
export function readPlace(pasted: string): Spot | null {
  const text = decoded(pasted.trim())
  for (const shape of SHAPES) {
    const found = shape.exec(text)
    if (found) return { lat: Number(found[1]), lng: Number(found[2]) }
  }
  const d = DEGREES.exec(text)
  if (!d) return null
  const angle = (deg: string, min: string, sec: string, minus: boolean) => (minus ? -1 : 1) * (Number(deg) + Number(min) / 60 + Number(sec) / 3600)
  return { lat: angle(d[1], d[2], d[3], d[4] === "S"), lng: angle(d[5], d[6], d[7], d[8] === "W") }
}

/** The link Google's Share button makes. It holds no numbers, so the server has to look up where it leads. */
export const shortLink = (pasted: string) => /https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w-]+/.exec(pasted)?.[0] ?? null
