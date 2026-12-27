'use client';

import { useCallback, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useErrorMessage } from '../ui/use-error';

/** Runs a mutation with busy/error state and refreshes server data afterwards. */
export function useAction() {
  const router = useRouter();
  const message = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const run = useCallback(
    async (task: () => Promise<unknown>, success = '') => {
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await task();
        setNotice(success);
        router.refresh();
        return true;
      } catch (err) {
        setError(message(err));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [router, message],
  );

  return { busy, error, notice, run, setError };
}
