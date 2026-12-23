import type { SendResult } from "./sms"

/** WhatsApp Cloud API. Each template name must be approved by Meta as a utility template first. */
export async function sendWhatsApp(to: string, template: string, params: string[]): Promise<SendResult> {
  const { WHATSAPP_PHONE_ID: phoneId, WHATSAPP_TOKEN: token } = process.env
  if (!phoneId || !token) return { status: "not_configured" }
  const version = process.env.WHATSAPP_API_VERSION || "v23.0"
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.replace("+", ""),
        type: "template",
        template: {
          name: template,
          language: { code: "en" },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    })
    return res.ok ? { status: "sent" } : { status: "failed", error: `WhatsApp answered ${res.status}` }
  } catch (e) {
    return { status: "failed", error: (e as Error).message }
  }
}
