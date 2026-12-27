import type { ServiceRow } from '@/components/site/service-index';
import { services, type Service } from '@/content/services';
import { servicePhoto } from './media';

export function serviceRows(locale: 'de' | 'en', list: Service[] = services): ServiceRow[] {
  return list.map((s) => ({ slug: s.slug[locale], title: s.title[locale], teaser: s.teaser[locale], photo: servicePhoto(s.key) }));
}
