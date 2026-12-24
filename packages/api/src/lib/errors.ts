import { MedusaError } from "@medusajs/framework/utils"
import type { ZodType } from "zod"

export const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)
export const notAllowed = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
export const notFound = (message: string) => new MedusaError(MedusaError.Types.NOT_FOUND, message)

/** Turns a rule violation from the pure helpers into a 400 the screens can show as is. */
export function ruled<T>(fn: () => T): T {
  try {
    return fn()
  } catch (e) {
    throw invalid((e as Error).message)
  }
}

type Issue = { path: PropertyKey[]; message: string; code?: string; minimum?: number | bigint; maximum?: number | bigint; origin?: string }

/** Buyers and workshops read these. Messages we wrote ourselves pass through; the library's own are put in plain words. */
export function plainIssue(issue: Issue): string {
  const ours = !/^(Invalid|Too (small|big)|Unrecognized)/.test(issue.message)
  // A rule about several boxes together has no box of its own to name.
  if (ours && !issue.path.length) return issue.message
  const field = String(issue.path.filter((p) => typeof p === "string").at(-1) ?? "request").replace(/_/g, " ").replace(/ mm$/, "")
  const name = field[0].toUpperCase() + field.slice(1)
  if (ours) return `${name}: ${issue.message}`
  if (issue.code === "too_small" && issue.origin !== "string") return `${name} can't be less than ${issue.minimum}`
  if (issue.code === "too_big") return issue.origin === "string" ? `${name} is too long` : `${name} can't be more than ${issue.maximum}`
  return `Check the ${field}`
}

export function parse<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {})
  if (!result.success) {
    throw invalid(plainIssue(result.error.issues[0]))
  }
  return result.data
}
