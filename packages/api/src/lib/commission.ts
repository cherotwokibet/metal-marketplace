/** Rates are basis points (800 = 8%) so the sum stays in whole numbers. */
export const commissionAmount = (base: number, rateBps: number) => Math.round((base * rateBps) / 10_000)

/** YYYY-MM in Nairobi time, the month a commission is invoiced in. */
export const invoiceMonth = (at: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit" })
    .format(at)
    .slice(0, 7)
