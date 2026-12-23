export type SendResult = { status: "sent" | "failed" | "not_configured"; error?: string }

/** Africa's Talking bulk SMS. Use the username "sandbox" to test against their simulator. */
export async function sendSms(to: string, message: string): Promise<SendResult> {
  const { AT_USERNAME: username, AT_API_KEY: apiKey, AT_SENDER_ID: from } = process.env
  if (!username || !apiKey) return { status: "not_configured" }
  const host = username === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com"
  try {
    const res = await fetch(`https://${host}/version1/messaging`, {
      method: "POST",
      headers: { apiKey, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, to, message, ...(from ? { from } : {}) }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return { status: "failed", error: `Africa's Talking answered ${res.status}` }
    const body = (await res.json()) as { SMSMessageData?: { Recipients?: { status: string; statusCode: number }[] } }
    const recipient = body.SMSMessageData?.Recipients?.[0]
    // 100-102 are processed, sent and queued.
    return recipient && recipient.statusCode >= 100 && recipient.statusCode <= 102
      ? { status: "sent" }
      : { status: "failed", error: recipient?.status ?? "No recipient accepted" }
  } catch (e) {
    return { status: "failed", error: (e as Error).message }
  }
}
