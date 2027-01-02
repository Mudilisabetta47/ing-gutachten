import { getTranslations } from 'next-intl/server';
import { PageTitle } from '@/components/app/ui';
import { CompanyRates, PricingSettingsForm } from '@/components/ops/settings-forms';
import { requirePage } from '@/server/auth/guard';
import { getPricingSettings, getVehicleClasses } from '@/server/content/queries';
import { getDb } from '@/server/db';
import { companies, companyRates } from '@/server/db/schema';
import { ResourceSection } from '@/server/resources/page';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  const session = await requirePage(locale, 'ops.pricing');
  const t = await getTranslations('ops.nav');
  const db = getDb();
  const [settings, classes, companyRows, rates] = await Promise.all([getPricingSettings(), getVehicleClasses(), db.select().from(companies).orderBy(companies.name), db.select().from(companyRates)]);
  return (
    <>
      <PageTitle title={t('pricing')} />
      <div className="space-y-6">
        <ResourceSection name="vehicleClasses" role={session.user.role} />
        <PricingSettingsForm settings={settings} />
        <ResourceSection name="regionalRates" role={session.user.role} />
        <ResourceSection name="extras" role={session.user.role} />
        <ResourceSection name="airports" role={session.user.role} />
        <ResourceSection name="fixedRoutes" role={session.user.role} />
        <ResourceSection name="discountCodes" role={session.user.role} />
        <CompanyRates companies={companyRows.map((c) => ({ id: c.id, name: c.name }))} classes={classes.map((c) => ({ id: c.id, name: c.name[locale] }))} rates={rates} />
        <ResourceSection name="holidays" role={session.user.role} />
        <ResourceSection name="serviceAreas" role={session.user.role} />
      </div>
    </>
  );
}
