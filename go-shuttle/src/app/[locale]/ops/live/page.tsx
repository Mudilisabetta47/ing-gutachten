import { redirect } from '@/i18n/navigation';

/** The live view is part of the control room now; old bookmarks keep working. */
export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en' }> }) {
  const { locale } = await params;
  redirect({ href: '/ops', locale });
}
