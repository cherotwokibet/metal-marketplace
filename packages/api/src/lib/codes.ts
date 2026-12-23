import { createHmac, randomInt, timingSafeEqual } from "crypto"

export const MAX_CODE_ATTEMPTS = 5

export const sixDigitCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0")

export const hashCode = (code: string, salt: string, secret: string) =>
  createHmac("sha256", secret).update(`${salt}:${code}`).digest("hex")

export function sameCode(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
