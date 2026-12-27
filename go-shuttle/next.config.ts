import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The app lives in a sub-directory of a repository that has its own lockfile.
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  reactStrictMode: true,
  // Native / Node-only packages must not be bundled into route handlers.
  serverExternalPackages: ['pg', 'ioredis', 'bullmq', 'pdf-lib', '@pdf-lib/fontkit', 'dejavu-fonts-ttf', 'nodemailer'],
  outputFileTracingIncludes: {
    '/**': ['./node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf', './node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'],
  },
};

export default withNextIntl(nextConfig);
