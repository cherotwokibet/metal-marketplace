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

export function parse<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {})
  if (!result.success) {
    const issue = result.error.issues[0]
    throw invalid(`${issue.path.join(".") || "request"}: ${issue.message}`)
  }
  return result.data
}
