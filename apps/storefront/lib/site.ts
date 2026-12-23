export const site = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME || "Metalwork Marketplace",
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE || "",
  /** For the chat button. The phone number is used when only that is set. */
  whatsapp: (process.env.NEXT_PUBLIC_SHOP_WHATSAPP || process.env.NEXT_PUBLIC_SHOP_PHONE || "").replace(/\D/g, "").replace(/^0/, "254"),
  url: process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:8000"),
  /** Shows a banner and keeps the site out of search engines. */
  demo: process.env.NEXT_PUBLIC_DEMO === "true",
}

export const whatsappLink = (text: string) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`
