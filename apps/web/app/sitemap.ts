import type { MetadataRoute } from "next"
import { getWebBaseUrl } from "@/lib/seo"
import {
  getFontsRegistry,
  getLogosRegistry,
  slugifyRegistryName,
} from "@/lib/registry"

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getWebBaseUrl()
  const now = new Date()

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/fonts`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/logos`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${baseUrl}/fonts/request`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/logos/request`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ]

  const [fonts, logos] = await Promise.all([
    getFontsRegistry(),
    getLogosRegistry(),
  ])

  const fontRoutes: MetadataRoute.Sitemap = fonts.map((font) => ({
    url: `${baseUrl}/fonts/${slugifyRegistryName(font.name)}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.85,
  }))

  const logoRoutes: MetadataRoute.Sitemap = logos.map((logo) => ({
    url: `${baseUrl}/logos/${slugifyRegistryName(logo.name)}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.85,
  }))

  return [...staticRoutes, ...fontRoutes, ...logoRoutes]
}

