import type { ReactNode } from 'react';

// The <html> element lives in [locale]/layout.tsx so that `lang` matches the route.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
