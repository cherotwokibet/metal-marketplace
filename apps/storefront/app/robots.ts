import type { MetadataRoute } from "next"
import { site } from "@/lib/site"

export default function robots(): MetadataRoute.Robots {
  if (site.demo) return { rules: { userAgent: "*", disallow: "/" } }
  return { rules: { userAgent: "*", disallow: ["/api/", "/orders", "/quotes", "/basket", "/checkout"] }, sitemap: `${site.url}/sitemap.xml` }
}
