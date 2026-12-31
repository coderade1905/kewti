import type { Metadata } from "next"
import type React from "react"
import { getWebBaseUrl } from "@/lib/seo"

const baseUrl = getWebBaseUrl()

export const metadata: Metadata = {
  title: "Ethiopian Logos - 60+ SVG & PNG Ethiopian Brand Logos",
  description:
    "Browse and download 60+ Ethiopian bank, telecom, government, university, and startup logos in SVG and PNG formats. Install directly with npx kewti-cli.",
  keywords: [
    "ethiopian logos",
    "ethiopian bank logos svg",
    "commercial bank of ethiopia logo",
    "telebirr logo svg",
    "ethio telecom logo",
    "ethiopian company logos",
    "kewti logos",
  ],
  alternates: {
    canonical: "/logos",
  },
  openGraph: {
    type: "website",
    url: `${baseUrl}/logos`,
    siteName: "Kewti",
    title: "Ethiopian Logos - 60+ SVG & PNG Ethiopian Brand Logos | Kewti",
    description:
      "Browse and download 60+ Ethiopian bank, telecom, university, and company logos in SVG and PNG.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ethiopian Logos - 60+ SVG & PNG Ethiopian Brand Logos | Kewti",
    description:
      "Browse and download 60+ Ethiopian bank, telecom, university, and company logos in SVG and PNG.",
  },
}

export default function LogosLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return <>{children}</>
}

