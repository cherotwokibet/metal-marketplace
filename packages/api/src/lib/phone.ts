/** Kenyan mobile number in +2547… / +2541… form, or null when it isn't one. */
export function normalizeKenyanPhone(input: string): string | null {
  const digits = input.replace(/[\s()\-.]/g, "").replace(/^\+/, "")
  const match = digits.match(/^(?:254|0)?([17]\d{8})$/)
  return match ? `+254${match[1]}` : null
}

export const maskPhone = (phone: string) => `${phone.slice(0, 6)}***${phone.slice(-3)}`

/** Contacts stay hidden until a quote is accepted, so numbers and emails are blanked in chat. */
export function hideContacts(text: string): string {
  return text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[hidden until you accept a quote]")
    .replace(/(?:\+?254|0)[\s\-.]?[17](?:[\s\-.]?\d){8}/g, "[hidden until you accept a quote]")
}
