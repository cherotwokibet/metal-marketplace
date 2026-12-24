const UNITS = { cm: 10, mm: 1, ft: 304.8 } as const
export type Unit = keyof typeof UNITS

/** Whole millimetres from what the buyer typed, or null when it isn't one clear number. "1,200" is a thousand in mm and cm, and "4,5" is four and a half. */
export const toMm = (text: string, unit: Unit) => {
  let number = text.trim().toLowerCase().replace(/\s*(mm|cm|ft|feet)$/, "")
  if (unit !== "ft" && /^\d{1,3}([ ,.]\d{3})+$/.test(number)) number = number.replace(/[ ,.]/g, "")
  number = number.replace(",", ".")
  const n = /^\d*\.?\d*$/.test(number) ? Number.parseFloat(number) : Number.NaN
  return n > 0 ? Math.round(n * UNITS[unit]) : null
}
export const show = (mm: number, unit: Unit) => String(Math.round((mm / UNITS[unit]) * 1000) / 1000)
