'use client';

import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { airportPages, cities } from '@/content/locations';
import { services } from '@/content/services';
import { localeNames, locales, type Locale } from '@/i18n/config';
import { usePathname, useRouter } from '@/i18n/navigation';

/** Translates localised slugs so switching language keeps the same page. */
function translateParams(params: Record<string, string>, from: Locale, to: Locale) {
  const next = { ...params };
  delete next.locale;
  const map = (list: { slug: Record<Locale, string> }[], value?: string) => list.find((e) => e.slug[from] === value)?.slug[to] ?? value!;
  if (next.slug) next.slug = map(services, next.slug);
  if (next.city) next.city = map(cities, next.city);
  if (next.code) next.code = map(airportPages, next.code);
  return next;
}

export function LanguageSwitcher({ light }: { light?: boolean }) {
  const t = useTranslations('site.nav');
  const locale = useLocale();
  const pathname = usePathname();
  const params = useParams<Record<string, string>>();
  const router = useRouter();

  return (
    <div role="group" aria-label={t('language')} className="inline-flex gap-1 text-[0.75rem] font-extrabold">
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={localeNames[l]}
          aria-pressed={l === locale}
          className={`rounded-full px-2 py-1 uppercase transition-colors ${l === locale ? (light ? 'bg-white/15 text-white' : 'bg-mist text-navy-900') : light ? 'text-white/60 hover:text-white' : 'text-muted hover:text-navy-900'}`}
          onClick={() => {
            const target = { pathname, params: translateParams(params, locale, l) };
            const search = window.location.search;
            // Query strings (tracking or access tokens) survive a language change.
            router.replace({ ...(target as unknown as { pathname: '/'; params: never }), query: Object.fromEntries(new URLSearchParams(search)) }, { locale: l });
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
