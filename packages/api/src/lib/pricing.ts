export const PRICING_MODES = ["fixed", "per_sqft", "per_metre"] as const
export type PricingMode = (typeof PRICING_MODES)[number]

export type PricingRule = {
  mode: PricingMode
  /** KES per piece, per square foot or per metre, depending on `mode`. */
  rate: number
  /** Lowest price for one piece, in KES. */
  min_charge: number
  min_width_mm: number | null
  max_width_mm: number | null
  min_height_mm: number | null
  max_height_mm: number | null
}

export type Dimensions = { width_mm?: number | null; height_mm?: number | null }

export const MM2_PER_SQFT = 304.8 * 304.8

export class PricingError extends Error {}

function checkSide(name: string, value: number | null | undefined, min: number | null, max: number | null) {
  if (!value || !Number.isInteger(value) || value <= 0) {
    throw new PricingError(`Enter the ${name} in millimetres`)
  }
  if (min !== null && value < min) {
    throw new PricingError(`The smallest ${name} is ${min} mm`)
  }
  if (max !== null && value > max) {
    throw new PricingError(`The largest ${name} is ${max} mm`)
  }
  return value
}

/** Price of one piece in whole shillings. For `per_metre`, the length is `width_mm`. */
export function unitPrice(rule: PricingRule, size: Dimensions = {}): number {
  if (rule.mode === "fixed") {
    return Math.max(Math.round(rule.rate), rule.min_charge)
  }

  const width = checkSide(
    rule.mode === "per_metre" ? "length" : "width",
    size.width_mm,
    rule.min_width_mm,
    rule.max_width_mm
  )

  if (rule.mode === "per_metre") {
    return Math.max(Math.round((rule.rate * width) / 1000), rule.min_charge)
  }

  const height = checkSide("height", size.height_mm, rule.min_height_mm, rule.max_height_mm)
  return Math.max(Math.round((rule.rate * width * height) / MM2_PER_SQFT), rule.min_charge)
}
