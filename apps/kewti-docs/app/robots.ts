import type { MetadataRoute } from 'next';
import { getDocsBaseUrl } from '@/lib/shared';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getDocsBaseUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/llms.mdx/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

