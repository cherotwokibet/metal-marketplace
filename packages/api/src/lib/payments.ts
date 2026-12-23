type Counted = { amount: number; voided_at: Date | string | null }

export const paidTotal = (records: Counted[]) =>
  records.reduce((sum, r) => (r.voided_at ? sum : sum + r.amount), 0)

export function paymentKind(amount: number, paidBefore: number, total: number): "deposit" | "balance" | "full" {
  if (paidBefore === 0) return amount >= total ? "full" : "deposit"
  return "balance"
}

/** M-Pesa confirmation codes are ten letters and digits, such as SGH7X2K9QP. */
export const normalizeMpesaCode = (code: string) => {
  const clean = code.trim().toUpperCase()
  return /^[A-Z0-9]{10}$/.test(clean) ? clean : null
}
