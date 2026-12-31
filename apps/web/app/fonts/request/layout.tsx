import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = {
  title: "Submit or Request an Ethiopian Font",
  description:
    "Submit a new Ethiopian, Amharic, or Ge'ez font to the Kewti Fonts directory so developers and designers can discover and use it.",
  alternates: {
    canonical: "/fonts/request",
  },
}

export default function FontRequestLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return <>{children}</>
}

