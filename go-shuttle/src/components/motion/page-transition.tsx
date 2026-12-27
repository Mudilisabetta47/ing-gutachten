import type { ReactNode } from 'react';

/** CSS-only entrance: content is visible without JavaScript and in the server HTML. */
export function PageTransition({ children }: { children: ReactNode }) {
  return <div className="page-in">{children}</div>;
}
