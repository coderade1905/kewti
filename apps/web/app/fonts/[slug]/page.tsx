import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import type { JSX } from "react"
import HeroBackground from "@/components/Hero/HeroBackground"
import Navbar from "@/components/Navbar/Navbar"
import {
  getFontBySlug,
  getFontsRegistry,
  slugifyRegistryName,
} from "@/lib/registry"
import { getWebBaseUrl, PUBLIC_REGISTRY_URL } from "@/lib/seo"

export const revalidate = 3600

export async function generateStaticParams() {
  const fonts = await getFontsRegistry()
  return fonts.map((font) => ({
    slug: slugifyRegistryName(font.name),
  }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const font = await getFontBySlug(slug)
  if (!font) {
    return {
      title: "Font Not Found",
    }
  }

  const baseUrl = getWebBaseUrl()
  const canonicalPath = `/fonts/${slugifyRegistryName(font.name)}`
  const creator = font.createdBy || "Ethiopian Type Designer"
  const variants = font.files
    .filter((f) => f.type === "font")
    .map((f) => f.variant || "regular")
    .join(", ")

  const title = `${font.title} - Ethiopian Ge'ez Font`
  const description = `Download ${font.title} Ethiopian & Amharic font (${font.fontType}${variants ? `: ${variants}` : ""}) by ${creator}. License: ${font.license}. Install via npx kewti-cli font ${font.name} or download directly.`

  return {
    title,
    description,
    keywords: [
      font.title,
      font.name,
      `${font.title} font`,
      `${font.title} ethiopian font`,
      `${font.title} amharic font`,
      `${font.title} download`,
      "ethiopian fonts",
      "amharic fonts",
      "geez fonts",
      "kewti fonts",
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      url: `${baseUrl}${canonicalPath}`,
      siteName: "Kewti",
      title: `${title} | Kewti`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Kewti`,
      description,
    },
  }
}

export default async function FontDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<JSX.Element> {
  const { slug } = await params
  const font = await getFontBySlug(slug)
  if (!font) notFound()

  const baseUrl = getWebBaseUrl()
  const canonicalUrl = `${baseUrl}/fonts/${slugifyRegistryName(font.name)}`
  const registryBase = PUBLIC_REGISTRY_URL.replace(/\/+$/, "")
  const fontFiles = font.files.filter((f) => f.type === "font")

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CreativeWork",
        name: `${font.title} Ethiopian Font`,
        headline: `${font.title} - Ethiopian & Ge'ez Font`,
        description: `${font.title} is an Ethiopian / Amharic (${font.fontType}) font${font.createdBy ? ` created by ${font.createdBy}` : ""}.`,
        url: canonicalUrl,
        license: font.license,
        creator: font.createdBy
          ? { "@type": "Person", name: font.createdBy }
          : undefined,
        keywords: `${font.title}, ethiopian font, amharic font, geez font`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: baseUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Ethiopian Fonts",
            item: `${baseUrl}/fonts`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: font.title,
            item: canonicalUrl,
          },
        ],
      },
    ],
  }

  return (
    <div className="bg-kewti-dark min-h-screen text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HeroBackground>
        <Navbar
          logotext={
            <i>
              <span className="font-sans text-2xl font-bold text-orange-500">
                Fonts
              </span>
            </i>
          }
        />

        <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex items-center gap-2 text-xs text-neutral-400"
          >
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <span>/</span>
            <Link href="/fonts" className="hover:text-white">
              Ethiopian Fonts
            </Link>
            <span>/</span>
            <span className="text-orange-400">{font.title}</span>
          </nav>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-6 sm:p-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {font.title}
            </h1>
            <p className="mt-2 text-sm text-neutral-300">
              Ethiopian / Amharic &amp; Ge&apos;ez {font.fontType} font
              {font.createdBy ? ` created by ${font.createdBy}` : ""}.
            </p>

            <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-neutral-800 py-5 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-neutral-400">Designer / Creator</dt>
                <dd className="mt-1 font-medium text-white">
                  {font.createdBy || "Unknown Designer"}
                </dd>
              </div>
              <div>
                <dt className="text-neutral-400">License</dt>
                <dd className="mt-1 font-medium text-white">{font.license}</dd>
              </div>
              <div>
                <dt className="text-neutral-400">Format</dt>
                <dd className="mt-1 font-medium uppercase text-white">
                  {font.fontType}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
                Install with Kewti CLI
              </h2>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-sm text-orange-300">
                <code>{`npx kewti-cli font "${font.name}"`}</code>
              </pre>
            </div>

            <div className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
                Available Font Variants ({fontFiles.length})
              </h2>
              <ul className="mt-3 space-y-2">
                {fontFiles.map((file) => (
                  <li
                    key={file.path}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-sm"
                  >
                    <span className="font-mono text-xs uppercase tracking-wider text-orange-400">
                      {file.variant || "regular"}
                    </span>
                    <a
                      href={`${registryBase}/${file.path}`}
                      download
                      className="rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-orange-500 hover:text-orange-400"
                    >
                      Download Font File
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/fonts?font=${encodeURIComponent(font.name)}`}
                className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
              >
                Preview {font.title} Live
              </Link>
              <Link
                href="/fonts"
                className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-200 transition-colors hover:border-neutral-500 hover:text-white"
              >
                Browse All Ethiopian Fonts
              </Link>
            </div>
          </div>
        </main>
      </HeroBackground>
    </div>
  )
}

