import { RootProvider } from 'fumadocs-ui/provider/next';
import './global.css';
import { Inter } from 'next/font/google';
import type { Metadata } from 'next';
import { appName, getDocsBaseUrl } from '@/lib/shared';

const inter = Inter({
  subsets: ['latin'],
});

const baseUrl = getDocsBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: `${appName} - Ethiopian React UI Components, Fonts & Logos`,
    template: '%s | Kewti',
  },
  description:
    'Official documentation for Kewti, an Ethiopian-first React & Next.js UI component library featuring Ethiopian Calendar, Amharic phonetic input, Ge\'ez numerals, Ethiopian fonts, and Ethiopian brand logos.',
  keywords: [
    'kewti',
    'kewti docs',
    'kewti-cli',
    'ethiopian calendar',
    'ethiopian calender',
    'ethiopian date picker',
    'ethiopian fonts',
    'amharic fonts',
    'geez fonts',
    'ethiopian react components',
    'amharic input',
    'amharic transliteration',
    'geez numerals',
    'ethiopian time',
    'ethiopian logos',
    'ethiopian location selector',
    'kenat',
    'tailwind css ethiopia',
  ],
  authors: [{ name: 'Kewti Team', url: 'https://github.com/coderade1905/kewti' }],
  creator: 'Kewti',
  publisher: 'Kewti',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: baseUrl,
    siteName: appName,
    title: `${appName} - Ethiopian React UI Components, Fonts & Logos`,
    description:
      'Build localized Ethiopian web apps fast with Kewti: Ethiopian Calendar, Amharic phonetic typing, Ge\'ez numerals, 60+ Ethiopian logos, and Ethiopic fonts.',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${appName} - Ethiopian React UI Components, Fonts & Logos`,
    description:
      'Build localized Ethiopian web apps fast with Kewti: Ethiopian Calendar, Amharic phonetic typing, Ge\'ez numerals, 60+ Ethiopian logos, and Ethiopic fonts.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={inter.className} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <RootProvider theme={{ defaultTheme: 'dark' }}>{children}</RootProvider>
      </body>
    </html>
  );
}
