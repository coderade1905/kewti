import type { Metadata } from "next"
import type React from "react"
import { getWebBaseUrl } from "@/lib/seo"

const baseUrl = getWebBaseUrl()

export const metadata: Metadata = {
  title: "Ethiopian Fonts - Free Amharic & Ge'ez Fonts Directory",
  description:
    "Browse, preview, and download 50+ free Ethiopian, Amharic, and Ge'ez fonts including Balderasu, Bela Bereka, Qal, Selam, Abyssinica SIL, Adwa, Brana, and Chiret. Install in React & Next.js with npx kewti-cli.",
  keywords: [
    "ethiopian fonts",
    "amharic fonts",
    "geez fonts",
    "free ethiopian fonts",
    "ethiopian fonts download",
    "amharic web fonts",
    "balderasu font",
    "bela bereka font",
    "abyssinica sil",
    "qal font",
    "selam font",
    "kewti fonts",
  ],
  alternates: {
    canonical: "/fonts",
  },
  openGraph: {
    type: "website",
    url: `${baseUrl}/fonts`,
    siteName: "Kewti",
    title: "Ethiopian Fonts - Free Amharic & Ge'ez Fonts Directory | Kewti",
    description:
      "Browse, preview, and download 50+ Ethiopian, Amharic, and Ge'ez fonts for web and design projects.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ethiopian Fonts - Free Amharic & Ge'ez Fonts Directory | Kewti",
    description:
      "Browse, preview, and download 50+ Ethiopian, Amharic, and Ge'ez fonts for web and design projects.",
  },
}

export default function FontsLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return <>{children}</>
}

