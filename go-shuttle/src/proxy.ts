import createMiddleware from 'next-intl/middleware';
import type { NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

function contentSecurityPolicy(nonce: string) {
  const dev = process.env.NODE_ENV === 'development';
  const mapHosts = process.env.MAP_CSP_HOSTS ?? '';
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // Motion libraries animate through style attributes, which cannot carry a nonce.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${mapHosts}`,
    "font-src 'self'",
    `media-src 'self' blob: ${process.env.MEDIA_CSP_HOSTS ?? ''}`,
    `connect-src 'self' ${mapHosts}${dev ? ' ws:' : ''}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
    "frame-ancestors 'none'",
  ];
  return directives.map((d) => d.trim()).join('; ');
}

export default function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = contentSecurityPolicy(nonce);
  // Next.js reads the nonce from the request's CSP header while rendering.
  request.headers.set('content-security-policy', csp);
  request.headers.set('x-nonce', nonce);
  const response = intl(request);
  response.headers.set('content-security-policy', csp);
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  response.headers.set('x-frame-options', 'DENY');
  response.headers.set('permissions-policy', 'camera=(), microphone=(), payment=(self "https://checkout.stripe.com"), geolocation=(self)');
  if (process.env.NODE_ENV === 'production') {
    response.headers.set('strict-transport-security', 'max-age=63072000; includeSubDomains; preload');
  }
  return response;
}

export const config = {
  matcher: ['/((?!api|_next|media|icons|sw.js|manifest.webmanifest|sitemap.xml|robots.txt|opengraph-image|.*\\..*).*)'],
};
