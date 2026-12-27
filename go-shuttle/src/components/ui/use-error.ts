'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { ApiClientError } from '../api';

/** Maps API error codes to localised messages. */
export function useErrorMessage() {
  const t = useTranslations('common.errors');
  return useCallback(
    (error: unknown) => {
      const code = error instanceof ApiClientError ? error.code : 'server_error';
      return t.has(code as Parameters<typeof t>[0]) ? t(code as Parameters<typeof t>[0]) : t('server_error');
    },
    [t],
  );
}
