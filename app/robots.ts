import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: ['/admin', '/api/', '/legacy-save'] },
    sitemap: 'https://torontodays.com/sitemap.xml',
  };
}
