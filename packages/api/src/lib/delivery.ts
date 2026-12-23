export const SIZE_CLASSES = ["S", "M", "L", "XL"] as const
export type SizeClass = (typeof SIZE_CLASSES)[number]

export type ZoneRates = {
  rate_s: number | null
  rate_m: number | null
  rate_l: number | null
  rate_xl: number | null
}

/** One trip carries the whole order, so the biggest item decides the vehicle. */
export function largestSizeClass(classes: SizeClass[]): SizeClass {
  return classes.reduce<SizeClass>(
    (max, c) => (SIZE_CLASSES.indexOf(c) > SIZE_CLASSES.indexOf(max) ? c : max),
    "S"
  )
}

/** Null means the zone has no set rate for this size and staff must quote the trip. */
export function deliveryFee(zone: ZoneRates, sizeClass: SizeClass): number | null {
  const key = `rate_${sizeClass.toLowerCase()}` as keyof ZoneRates
  return zone[key] ?? null
}
