'use client';

import { motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { cities } from '@/content/locations';
import { Link } from '@/i18n/navigation';

/** Simplified national border, [lat, lng]. Schematic, not for navigation. */
const BORDER: [number, number][] = [
  [54.91, 8.65], [54.83, 9.43], [54.8, 9.95], [54.45, 10.15], [54.45, 11.15], [54.0, 10.85], [54.15, 11.5], [54.18, 12.1], [54.45, 12.5], [54.43, 13.4], [54.68, 13.43], [54.3, 13.7], [53.93, 14.23], [53.6, 14.3], [53.0, 14.4], [52.6, 14.6], [52.1, 14.75], [51.6, 14.73], [51.1, 15.03], [50.86, 14.82], [51.02, 14.3], [50.7, 13.5], [50.4, 12.9], [50.2, 12.1], [49.75, 12.5], [49.35, 12.7], [48.95, 13.4], [48.55, 13.73], [48.25, 12.9], [47.7, 13.05], [47.55, 13.0], [47.68, 12.2], [47.4, 11.3], [47.55, 10.45], [47.3, 10.2], [47.55, 9.65], [47.68, 9.2], [47.6, 8.6], [47.57, 7.6], [48.0, 7.57], [48.6, 7.82], [48.97, 8.2], [49.05, 7.5], [49.15, 7.0], [49.45, 6.4], [49.8, 6.5], [50.15, 6.1], [50.5, 6.3], [50.77, 6.0], [51.05, 5.9], [51.5, 6.2], [51.85, 5.98], [51.9, 6.6], [52.25, 7.05], [52.65, 6.75], [52.65, 7.07], [53.2, 7.2], [53.35, 7.0], [53.68, 7.25], [53.7, 8.0], [53.5, 8.15], [53.6, 8.55], [53.87, 8.7], [53.9, 9.1], [54.1, 8.85], [54.45, 8.65], [54.91, 8.65],
];

const W = 520;
const H = 680;
const project = (lat: number, lng: number): [number, number] => {
  const x = ((lng - 5.6) * Math.cos((51.2 * Math.PI) / 180) * W) / 6.2 + 12;
  const y = ((55.15 - lat) * H) / 8.1 + 6;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
};
const outline = BORDER.map(([lat, lng], i) => `${i ? 'L' : 'M'}${project(lat, lng).join(' ')}`).join(' ') + 'Z';

export function GermanyMap() {
  const locale = useLocale() as 'de' | 'en';
  const t = useTranslations('site.area');
  const reduced = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  const hub = project(53.0793, 8.8017);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
      <motion.svg viewBox={`0 0 ${W} ${H + 12}`} className="mx-auto w-full max-w-[480px]" role="img" aria-label={t('mapLabel')} initial="hidden" whileInView="shown" viewport={{ once: true, amount: 0.3 }}>
        <motion.path d={outline} fill="#ffffff" fillOpacity="0.04" stroke="#8ea6f9" strokeOpacity="0.55" strokeWidth="1.2" strokeLinejoin="round" variants={{ hidden: { pathLength: reduced ? 1 : 0 }, shown: { pathLength: 1, transition: { duration: 2.2, ease: [0.65, 0, 0.35, 1] } } }} />
        {cities.filter((c) => c.key !== 'bremen').map((c, i) => {
          const [x, y] = project(c.lat, c.lng);
          const mx = (hub[0] + x) / 2 + (y - hub[1]) * 0.16;
          const my = (hub[1] + y) / 2 - (x - hub[0]) * 0.16;
          return (
            <motion.path
              key={c.key}
              d={`M${hub.join(' ')} Q${mx} ${my} ${x} ${y}`}
              fill="none"
              stroke={active === c.key ? '#ffffff' : c.core ? '#5a7df7' : '#5a7df7'}
              strokeWidth={active === c.key ? 2 : 1.2}
              strokeDasharray={c.core ? undefined : '4 6'}
              opacity={active === c.key ? 1 : c.core ? 0.65 : 0.35}
              variants={{ hidden: { pathLength: reduced ? 1 : 0 }, shown: { pathLength: 1, transition: { delay: 0.8 + i * 0.09, duration: 1.1, ease: 'easeInOut' } } }}
            />
          );
        })}
        {cities.map((c) => {
          const [x, y] = project(c.lat, c.lng);
          const on = active === c.key;
          return (
            <g key={c.key} onMouseEnter={() => setActive(c.key)} onMouseLeave={() => setActive(null)}>
              {c.key === 'bremen' && !reduced && (
                <motion.circle cx={x} cy={y} r={6} fill="none" stroke="#8ea6f9" animate={{ r: [6, 22], opacity: [0.9, 0] }} transition={{ repeat: Infinity, duration: 2.4, ease: 'easeOut' }} />
              )}
              <circle cx={x} cy={y} r={on ? 7 : c.core ? 4.5 : 3.5} fill={c.core ? '#fff' : '#8ea6f9'} style={{ transition: 'r .3s' }} />
              {(on || ['bremen', 'hamburg', 'hannover', 'berlin', 'muenchen', 'frankfurt', 'duesseldorf', 'kiel'].includes(c.key)) && (
                <text x={x + (c.key === 'bremen' ? -10 : 10)} y={y + 4} textAnchor={c.key === 'bremen' ? 'end' : 'start'} fill="#fff" fontSize="13" fontWeight={on ? 800 : 600} opacity={on ? 1 : 0.8}>
                  {c.name[locale]}
                </text>
              )}
            </g>
          );
        })}
      </motion.svg>
      <div>
        {[true, false].map((core) => (
          <div key={String(core)} className={core ? '' : 'mt-8'}>
            <h3 className="text-[0.7rem] font-extrabold uppercase tracking-[0.18em] text-white/50">{core ? t('core') : t('onRequest')}</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {cities.filter((c) => c.core === core).map((c) => (
                <li key={c.key}>
                  <Link
                    href={{ pathname: '/locations/[city]', params: { city: c.slug[locale] } }}
                    className="inline-flex rounded-full border border-white/15 px-4 py-2 text-sm font-bold transition-colors hover:border-royal-300 hover:bg-royal-500"
                    onMouseEnter={() => setActive(c.key)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(c.key)}
                    onBlur={() => setActive(null)}
                  >
                    {c.name[locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-8 max-w-md text-xs leading-relaxed text-white/50">{t('note')}</p>
      </div>
    </div>
  );
}
