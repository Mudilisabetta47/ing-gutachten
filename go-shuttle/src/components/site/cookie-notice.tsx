'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/navigation';

export const COOKIE_CONSENT = 'gs_cookie_notice';

/** Only necessary cookies are used, so this is an information notice, not a consent wall. */
export function CookieNotice() {
  const t = useTranslations('site.cookies');
  const [show, setShow] = useState(false);
  useEffect(() => {
    setShow(!document.cookie.includes(`${COOKIE_CONSENT}=1`));
  }, []);
  if (!show) return null;
  return (
    <div role="region" aria-label={t('notice')} className="fixed inset-x-3 bottom-3 z-40 flex max-w-md flex-col gap-3 border border-navy-900 bg-white p-4 text-sm text-navy-900 sm:left-auto sm:flex-row sm:items-center">
      <p className="flex-1">
        {t('notice')}{' '}
        <Link href="/cookies" className="underline underline-offset-4">
          {t('details')}
        </Link>
      </p>
      <button
        type="button"
        className="btn btn-dark btn-sm"
        onClick={() => {
          document.cookie = `${COOKIE_CONSENT}=1; path=/; max-age=31536000; samesite=lax`;
          setShow(false);
        }}
      >
        {t('ok')}
      </button>
    </div>
  );
}
