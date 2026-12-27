import type { MetadataRoute } from 'next';
import { env } from '@/server/env';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const areas = ['/account', '/business/', '/ops', '/driver', '/auth', '/track', '/buchung', '/booking/', '/api'];
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: [...areas, ...areas.map((a) => `/en${a}`)] }],
    sitemap: `${env().APP_URL}/sitemap.xml`,
  };
}
