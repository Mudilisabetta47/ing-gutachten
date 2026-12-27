import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BookingFlow } from '@/components/booking/booking-flow';
import { bookingFlowProps } from '@/server/booking/flow-props';
import { pageMetadata } from '@/server/content/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: 'de' | 'en' }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'booking' });
  const s = await getTranslations({ locale, namespace: 'site.meta' });
  return pageMetadata({ locale, title: t('title'), description: s('description'), href: () => '/booking' });
}

export default async function BookingPage({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <BookingFlow {...await bookingFlowProps(locale)} />;
}
