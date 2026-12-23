export const MAX_QUOTES_PER_REQUEST = 5

export type MatchCandidate = {
  seller_id: string
  categories: string[]
  lat: number | null
  lng: number | null
  rating: number | null
}

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/** Same category first requirement, then near and well rated. A new workshop counts as 3.5 stars. */
export function matchWorkshops(
  request: { category: string; lat: number | null; lng: number | null },
  candidates: MatchCandidate[],
  limit = MAX_QUOTES_PER_REQUEST
): string[] {
  const score = (c: MatchCandidate) => {
    const km =
      request.lat !== null && request.lng !== null && c.lat !== null && c.lng !== null
        ? distanceKm({ lat: request.lat, lng: request.lng }, { lat: c.lat, lng: c.lng })
        : 10
    return (c.rating ?? 3.5) - Math.min(km, 100) / 10
  }
  return candidates
    .filter((c) => c.categories.includes(request.category))
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit)
    .map((c) => c.seller_id)
}
