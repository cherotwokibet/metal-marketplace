export const site = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME || "Metalwork Marketplace",
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE || "",
  url: process.env.NEXT_PUBLIC_SITE_URL
    || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:8000"),
  /** Shows a banner and keeps the site out of search engines. */
  demo: process.env.NEXT_PUBLIC_DEMO === "true",
}
