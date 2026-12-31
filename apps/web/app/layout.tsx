import React from "react"
import { Geist, Geist_Mono, JetBrains_Mono, Roboto } from "next/font/google"
import type { Metadata } from "next"
import "./index.css"

import "@workspace/ui/globals.css"
import { cn } from "@workspace/ui/lib/utils"
import { getWebBaseUrl } from "@/lib/seo"

const baseUrl = getWebBaseUrl()

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "Kewti - Ethiopian React UI Components, Fonts & Logos",
    template: "%s | Kewti",
  },
  description:
    "Ethiopian-first React UI component library, free Ethiopian & Ge'ez fonts directory, and 60+ Ethiopian brand logos. Build with Ethiopian Calendar, Amharic phonetic input, Ge'ez numerals, and Tailwind CSS.",
  keywords: [
    "kewti",
    "ethiopian calendar",
    "ethiopian calender",
    "ethiopian calendar react",
    "ethiopian fonts",
    "amharic fonts",
    "geez fonts",
    "free ethiopian fonts",
    "ethiopian logos",
    "ethiopian bank logos svg",
    "react ui components",
    "ethiopian web design",
    "ethiopian developers",
    "tailwind css components",
    "kewti-cli",
    "kenat",
  ],
  authors: [{ name: "Kewti Devs", url: "https://github.com/coderade1905/kewti" }],
  creator: "Kewti",
  publisher: "Kewti",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Kewti - Ethiopian React UI Components, Fonts & Logos",
    description:
      "Production-ready Ethiopian React UI components (Calendar, Time, Amharic Input, Ge'ez Numerals), free Ethiopian fonts, and Ethiopian brand logos.",
    type: "website",
    locale: "en_US",
    url: baseUrl,
    siteName: "Kewti",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kewti - Ethiopian React UI Components, Fonts & Logos",
    description:
      "Production-ready Ethiopian React UI components, free Ethiopian & Ge'ez fonts, and Ethiopian brand logos.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "xvZTXUTct4PI8p5WoU_AsSc8XN_O51l31f0B-6gBvzM",
  },
}

const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
})

const roboto = Roboto({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>): React.JSX.Element {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased dark", roboto.className, jetbrainsMono.variable)}
    >
      <body>{children}</body>
    </html>
  )
}
