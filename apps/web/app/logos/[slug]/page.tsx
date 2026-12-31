import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import type { JSX } from "react"
import HeroBackground from "@/components/Hero/HeroBackground"
import Navbar from "@/components/Navbar/Navbar"
import {
  getLogoBySlug,
  getLogosRegistry,
  slugifyRegistryName,
} from "@/lib/registry"
import { getWebBaseUrl, PUBLIC_REGISTRY_URL } from "@/lib/seo"

export const revalidate = 3600

export async function generateStaticParams() {
  const logos = await getLogosRegistry()
  return logos.map((logo) => ({
    slug: slugifyRegistryName(logo.name),
  }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const logo = await getLogoBySlug(slug)
  if (!logo) {
    return {
      title: "Logo Not Found",
    }
  }

  const baseUrl = getWebBaseUrl()
  const canonicalPath = `/logos/${slugifyRegistryName(logo.name)}`
  const formats = logo.files
    .map((f) => f.path.split(".").pop()?.toUpperCase())
    .filter(Boolean)
    .join(" & ")

  const title = `${logo.title} Logo (${formats || "SVG & PNG"})`
  const description = `Download the ${logo.title} logo in ${formats || "SVG and PNG"} format or install it in React via npx kewti-cli logo ${logo.name}.`

  return {
    title,
    description,
    keywords: [
      logo.title,
      `${logo.title} logo`,
      `${logo.title} logo svg`,
      `${logo.title} logo png`,
      "ethiopian logos",
      "ethiopian brand logos",
      "kewti logos",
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

export default async function LogoDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<JSX.Element> {
  const { slug } = await params
  const logo = await getLogoBySlug(slug)
  if (!logo) notFound()

  const baseUrl = getWebBaseUrl()
  const canonicalUrl = `${baseUrl}/logos/${slugifyRegistryName(logo.name)}`
  const registryBase = PUBLIC_REGISTRY_URL.replace(/\/+$/, "")
  const previewFile =
    logo.files.find((f) => f.path.toLowerCase().endsWith(".svg")) ||
    logo.files[0]

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ImageObject",
        name: `${logo.title} Logo`,
        contentUrl: previewFile ? `${registryBase}/${previewFile.path}` : undefined,
        url: canonicalUrl,
        description: `Official ${logo.title} logo in SVG and PNG formats for Ethiopian web applications.`,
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
            name: "Ethiopian Logos",
            item: `${baseUrl}/logos`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: logo.title,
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
                Logos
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
            <Link href="/logos" className="hover:text-white">
              Ethiopian Logos
            </Link>
            <span>/</span>
            <span className="text-orange-400">{logo.title}</span>
          </nav>

          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-6 sm:p-8">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {logo.title} Logo
            </h1>
            <p className="mt-2 text-sm text-neutral-300">
              Download {logo.title} logo assets or install directly into your
              React / Next.js project with Kewti.
            </p>

            {previewFile && (
              <div className="mt-6 flex h-44 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950/80 p-6">
                <Image
                  src={`${registryBase}/${previewFile.path}`}
                  alt={`${logo.title} logo`}
                  width={260}
                  height={140}
                  unoptimized
                  className="h-full max-h-32 w-auto object-contain"
                />
              </div>
            )}

            <div className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
                Install with Kewti CLI
              </h2>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-sm text-orange-300">
                <code>{`npx kewti-cli add ${logo.name}`}</code>
              </pre>
            </div>

            <div className="mt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">
                Available Formats
              </h2>
              <ul className="mt-3 space-y-2">
                {logo.files.map((file) => {
                  const ext = file.path.split(".").pop()?.toUpperCase() || "FILE"
                  return (
                    <li
                      key={file.path}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-sm"
                    >
                      <span className="font-mono text-xs uppercase tracking-wider text-orange-400">
                        {ext}
                      </span>
                      <a
                        href={`${registryBase}/${file.path}`}
                        download
                        className="rounded-md border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-orange-500 hover:text-orange-400"
                      >
                        Download {ext}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/logos"
                className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
              >
                Browse All Ethiopian Logos
              </Link>
            </div>
          </div>
        </main>
      </HeroBackground>
    </div>
  )
}

