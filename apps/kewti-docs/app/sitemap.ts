import type { MetadataRoute } from 'next';
import { source } from '@/lib/source';
import { getDocsBaseUrl } from '@/lib/shared';

export const revalidate = false;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getDocsBaseUrl();
  const now = new Date();

  const docPages = source.getPages().map((page) => {
    const isRootDocs = page.url === '/docs';
    const isFeaturePage =
      page.url.startsWith('/docs/components/') ||
      page.url.startsWith('/docs/fonts/') ||
      page.url.startsWith('/docs/logos/');

    return {
      url: `${baseUrl}${page.url}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: isRootDocs ? 1.0 : isFeaturePage ? 0.9 : 0.8,
    };
  });

  return docPages;
}

