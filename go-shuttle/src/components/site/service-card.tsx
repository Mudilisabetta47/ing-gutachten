import { Link } from '@/i18n/navigation';
import type { Service } from '@/content/services';
import { pick } from '@/i18n/config';
import { Icon } from '../ui/icon';
import { Motif } from './motif';

export function ServiceCard({ service, locale, large = false }: { service: Service; locale: string; large?: boolean }) {
  return (
    <Link
      href={{ pathname: '/services/[slug]', params: { slug: service.slug[locale === 'de' ? 'de' : 'en'] } }}
      className={`group relative flex min-h-56 flex-col justify-between overflow-hidden rounded-lg border border-line bg-white p-6 transition-[transform,box-shadow,border-color,color] duration-700 ease-out-expo hover:-translate-y-1 hover:border-navy-900 hover:text-white hover:shadow-[0_30px_60px_-30px_rgb(16_27_48/0.6)] focus-visible:text-white ${large ? 'md:col-span-2 md:min-h-72' : ''}`}
    >
      <span aria-hidden="true" className="absolute inset-0 bg-navy-900 [clip-path:circle(0%_at_10%_90%)] transition-[clip-path] duration-700 ease-out-expo group-hover:[clip-path:circle(150%_at_10%_90%)] group-focus-visible:[clip-path:circle(150%_at_10%_90%)]" />
      <Motif name={service.motif} className="absolute inset-0 size-full opacity-0 transition-[opacity,transform] duration-1000 ease-out-expo group-hover:scale-105 group-hover:opacity-50 group-focus-visible:opacity-50" />
      <span className="relative grid size-11 place-items-center rounded-md bg-royal-50 text-royal-500 transition-colors duration-500 group-hover:bg-royal-500 group-hover:text-white">
        <Icon name={service.icon} size={22} />
      </span>
      <span className="relative mt-8 block">
        <span className="h3 block">{pick(service.title, locale)}</span>
        <span className="mt-2 block text-sm leading-relaxed text-muted transition-colors duration-500 group-hover:text-white/75 group-focus-visible:text-white/75">{pick(service.teaser, locale)}</span>
        <Icon name="arrow" className="mt-4 text-royal-500 transition-transform duration-500 ease-out-expo group-hover:translate-x-2 group-hover:text-royal-300" />
      </span>
    </Link>
  );
}
