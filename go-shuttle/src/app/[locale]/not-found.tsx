import { getTranslations } from 'next-intl/server';
import { Logo } from '@/components/brand/logo';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('site.notFound');
  return (
    <main className="on-dark grid min-h-screen place-items-center bg-navy-950 p-8 text-center text-white">
      <div>
        <Logo inverted />
        <p className="display mt-10 text-royal-300">404</p>
        <h1 className="h3 mt-2">{t('title')}</h1>
        <p className="mt-2 text-white/60">{t('text')}</p>
        <Link href="/" className="btn btn-light mt-8">
          {t('home')}
        </Link>
      </div>
    </main>
  );
}
