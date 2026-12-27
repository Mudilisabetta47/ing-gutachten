import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHero } from '@/components/site/page-hero';
import { CookieReset } from '@/components/site/cookie-reset';
import { pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'site.footer' });
  return pageMetadata({ locale, title: t('cookies'), description: t('cookies'), href: () => '/cookies' });
}

export default async function CookiesPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('site.cookies');
  const f = await getTranslations('site.footer');
  const rows = [
    ['gs_session', t('session'), t('sessionDuration')],
    ['NEXT_LOCALE', t('locale'), t('localeDuration')],
    ['gs_cookie_notice', t('consent'), t('consentDuration')],
  ];
  return (
    <>
      <PageHero eyebrow={f('legal')} title={f('cookies')} lead={t('notice')} />
      <section className="section">
        <div className="wrap max-w-3xl">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('tableName')}</th>
                  <th>{t('tablePurpose')}</th>
                  <th>{t('tableDuration')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([name, purpose, duration]) => (
                  <tr key={name}>
                    <td className="font-mono text-xs">{name}</td>
                    <td>{purpose}</td>
                    <td>{duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <CookieReset label={t('reset')} />
        </div>
      </section>
    </>
  );
}
