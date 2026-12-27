'use client';

import { motion } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { cities } from '@/content/locations';
import { Link } from '@/i18n/navigation';
import { GERMANY_BORDER } from '@/shared/germany';

const W = 520;
const H = 680;
const project = (lat: number, lng: number): [number, number] => {
  const x = ((lng - 5.6) * Math.cos((51.2 * Math.PI) / 180) * W) / 6.2 + 12;
  const y = ((55.15 - lat) * H) / 8.1 + 6;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
};
const outline = GERMANY_BORDER.map(([lat, lng], i) => `${i ? 'L' : 'M'}${project(lat, lng).join(' ')}`).join(' ') + 'Z';
const LABELLED = ['bremen', 'hamburg', 'hannover', 'berlin', 'muenchen', 'frankfurt', 'duesseldorf', 'kiel'];

/** Line map of Germany next to a typographic list of cities; hovering one highlights the other. */
export function Coverage() {
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const t = useTranslations('site.area');
  const reduced = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  const hub = project(53.0793, 8.8017);

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-24">
      <motion.svg viewBox={`0 0 ${W} ${H + 12}`} className="mx-auto w-full max-w-[520px] self-start lg:sticky lg:top-28" role="img" aria-label={t('mapLabel')} initial="hidden" whileInView="shown" viewport={{ once: true, amount: 0.25 }}>
        <motion.path d={outline} fill="#fff" stroke="#101b30" strokeWidth="1" strokeLinejoin="round" variants={{ hidden: { pathLength: reduced ? 1 : 0 }, shown: { pathLength: 1, transition: { duration: 2, ease: [0.65, 0, 0.35, 1] } } }} />
        {cities.filter((c) => c.key !== 'bremen').map((c, i) => {
          const [x, y] = project(c.lat, c.lng);
          return (
            <motion.path
              key={c.key}
              d={`M${hub.join(' ')} L${x} ${y}`}
              stroke="#2454f4"
              strokeWidth={active === c.key ? 2.5 : 0.8}
              opacity={active === c.key ? 1 : c.core ? 0.55 : 0.25}
              variants={{ hidden: { pathLength: reduced ? 1 : 0 }, shown: { pathLength: 1, transition: { delay: 0.9 + i * 0.05, duration: 0.9, ease: 'easeInOut' } } }}
            />
          );
        })}
        {cities.map((c) => {
          const [x, y] = project(c.lat, c.lng);
          const on = active === c.key;
          const size = on ? 12 : c.core ? 7 : 6;
          return (
            <g key={c.key} onMouseEnter={() => setActive(c.key)} onMouseLeave={() => setActive(null)}>
              <rect x={x - size / 2} y={y - size / 2} width={size} height={size} fill={c.core || on ? '#2454f4' : '#fff'} stroke="#2454f4" strokeWidth="1.5" />
              {(on || LABELLED.includes(c.key)) && (
                <text x={x + (c.key === 'bremen' ? -11 : 11)} y={y + 5} textAnchor={c.key === 'bremen' ? 'end' : 'start'} fill="#101b30" fontSize="14" fontWeight={on ? 700 : 500}>
                  {c.name[locale]}
                </text>
              )}
            </g>
          );
        })}
      </motion.svg>
      <div>
        {[true, false].map((core) => (
          <div key={String(core)} className={core ? '' : 'mt-14'}>
            <h3 className="eyebrow">{core ? t('core') : t('onRequest')}</h3>
            <ul className={`mt-3 border-t border-navy-900 ${core ? 'sm:columns-2 sm:gap-10' : ''}`}>
              {cities.filter((c) => c.core === core).map((c) => (
                <li key={c.key} className="break-inside-avoid border-b border-line">
                  <Link
                    href={{ pathname: '/locations/[city]', params: { city: c.slug[locale] } }}
                    className="group flex items-center justify-between py-3 text-xl font-medium tracking-tight transition-colors hover:text-royal-500 md:text-2xl"
                    onMouseEnter={() => setActive(c.key)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(c.key)}
                    onBlur={() => setActive(null)}
                  >
                    {c.name[locale]}
                    <span aria-hidden="true" className="size-2 scale-0 bg-royal-500 transition-transform duration-500 ease-out-expo group-hover:scale-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-8 max-w-md text-sm leading-relaxed text-muted">{t('note')}</p>
      </div>
    </div>
  );
}
