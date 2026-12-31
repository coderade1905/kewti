export function getWebBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`
  }
  return "https://kewti.dev"
}

export function getDocsSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_DOCS_PAGE) {
    return process.env.NEXT_PUBLIC_DOCS_PAGE.replace(/\/+$/, "")
  }
  return "https://docs.kewti.dev"
}

export const PUBLIC_REGISTRY_URL =
  process.env.NEXT_PUBLIC_REGISTRY || "https://kewti-registry.vercel.app"

