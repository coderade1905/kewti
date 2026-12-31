import Hero from "../components/Hero/Hero"
import { JSX } from "react"
import { getWebBaseUrl } from "@/lib/seo"

export default function Page(): JSX.Element {
  const baseUrl = getWebBaseUrl()
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Kewti",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Web",
    url: baseUrl,
    description:
      "Ethiopian-first React UI component library, Ethiopic & Ge'ez fonts directory, and Ethiopian brand logos registry.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    keywords:
      "ethiopian calendar, ethiopian fonts, amharic fonts, geez fonts, ethiopian react components, ethiopian logos",
  }

  return (
    <div className="bg-kewti-dark selection:bg-kewti-orange min-h-screen text-white selection:text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Hero />
    </div>
  )
}
