import fs from "node:fs/promises"
import path from "node:path"
import { cache } from "react"
import { PUBLIC_REGISTRY_URL } from "./seo"

export interface FontRegistryFile {
  path: string
  target: string
  type: "font" | "license" | string
  variant?: string
}

export interface FontRegistryItem {
  name: string
  title: string
  fontType: string
  folder: string
  license: string
  licenseFile: string
  createdBy?: string
  files: FontRegistryFile[]
  type: string
}

export interface LogoRegistryFile {
  path: string
  target: string
  type: string
}

export interface LogoRegistryItem {
  name: string
  title: string
  files: LogoRegistryFile[]
}

export function slugifyRegistryName(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

async function loadRegistryJson<T>(
  filename: string,
  fallbackUrl: string
): Promise<T[]> {
  const cwd = /*turbopackIgnore: true*/ process.cwd()
  const localCandidates = [
    path.join(/*turbopackIgnore: true*/ cwd, "..", "registry", "public", filename),
    path.join(/*turbopackIgnore: true*/ cwd, "apps", "registry", "public", filename),
  ]

  for (const candidate of localCandidates) {
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ candidate, "utf-8")
      const parsed = JSON.parse(raw) as { items?: T[] }
      if (Array.isArray(parsed.items)) {
        return parsed.items
      }
    } catch {
      // Try next candidate
    }
  }

  try {
    const res = await fetch(fallbackUrl, { next: { revalidate: 3600 } })
    if (res.ok) {
      const parsed = (await res.json()) as { items?: T[] }
      if (Array.isArray(parsed.items)) {
        return parsed.items
      }
    }
  } catch {
    // Return empty array if unreachable during build
  }

  return []
}

export const getFontsRegistry = cache(async (): Promise<FontRegistryItem[]> => {
  return loadRegistryJson<FontRegistryItem>(
    "fonts-registry.json",
    `${PUBLIC_REGISTRY_URL.replace(/\/+$/, "")}/fonts-registry.json`
  )
})

export async function getFontBySlug(
  slug: string
): Promise<FontRegistryItem | undefined> {
  const fonts = await getFontsRegistry()
  return fonts.find(
    (font) =>
      slugifyRegistryName(font.name) === slug ||
      slugifyRegistryName(font.folder) === slug ||
      slugifyRegistryName(font.title) === slug
  )
}

export const getLogosRegistry = cache(async (): Promise<LogoRegistryItem[]> => {
  return loadRegistryJson<LogoRegistryItem>(
    "logos-registry.json",
    `${PUBLIC_REGISTRY_URL.replace(/\/+$/, "")}/logos-registry.json`
  )
})

export async function getLogoBySlug(
  slug: string
): Promise<LogoRegistryItem | undefined> {
  const logos = await getLogosRegistry()
  return logos.find(
    (logo) =>
      slugifyRegistryName(logo.name) === slug ||
      slugifyRegistryName(logo.title) === slug
  )
}
