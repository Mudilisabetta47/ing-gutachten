'use client';

import type { ReactNode } from 'react';
import { useRouter } from '@/i18n/navigation';
import { saveDraft, type Draft } from '../booking/draft';

/** Starts the booking flow with page-specific presets. */
export function BookButton({ draft, className = 'btn btn-primary', children }: { draft: Draft; className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        saveDraft(draft);
        router.push('/booking');
      }}
    >
      {children}
    </button>
  );
}
