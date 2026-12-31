import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = {
  title: "Submit or Request an Ethiopian Logo",
  description:
    "Submit a new Ethiopian organization, bank, or startup logo (SVG or PNG) to the Kewti Logos registry.",
  alternates: {
    canonical: "/logos/request",
  },
}

export default function LogoRequestLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return <>{children}</>
}

