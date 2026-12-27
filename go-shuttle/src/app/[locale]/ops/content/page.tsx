import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { ContentEditor, ProviderForm } from '@/components/ops/settings-forms';
import { requirePage } from '@/server/auth/guard';
import { legalDefaults, legalSlugs } from '@/server/content/legal';
import { getContentPage, getProviderSettings } from '@/server/content/queries';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.content');
  const t = await getTranslations('ops.nav');
  const provider = await getProviderSettings();
  const pages = await Promise.all(
    legalSlugs.flatMap((slug) =>
      (['de', 'en'] as const).map(async (lang) => {
        const stored = await getContentPage(slug, lang);
        const page = stored ?? legalDefaults(slug, lang, provider);
        return { slug, locale: lang, title: page.title, body: page.body };
      }),
    ),
  );
  return (
    <>
      <PageTitle title={t('content')} />
      <div className="space-y-6">
        <ProviderForm data={provider} />
        <ContentEditor pages={pages} />
      </div>
    </>
  );
}
