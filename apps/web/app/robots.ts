import type { MetadataRoute } from "next"
import { getWebBaseUrl } from "@/lib/seo"

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getWebBaseUrl()

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

