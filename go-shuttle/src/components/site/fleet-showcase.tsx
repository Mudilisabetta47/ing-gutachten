'use client';

import { AnimatePresence, motion, useInView } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { fleetSlug } from '@/content/fleet';
import { Link, useRouter } from '@/i18n/navigation';
import { useLocale } from 'next-intl';
import { saveDraft } from '../booking/draft';
import { Frame } from '../media/frame';
import { Icon } from '../ui/icon';

export type FleetClass = {
  code: string;
  name: string;
  description: string;
  examples: string;
  photo: string | null;
  maxPassengers: number;
  maxLuggage: number;
  onRequestOnly?: boolean;
};

function Specs({ item }: { item: FleetClass }) {
  const t = useTranslations('site.fleet');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const router = useRouter();
  return (
    <>
      <p className="mt-3 max-w-md leading-relaxed text-muted">{item.description}</p>
      <dl className="mt-5 max-w-md border-t border-line text-[0.95rem]">
        <div className="flex justify-between gap-6 border-b border-line py-2.5">
          <dt className="text-muted">{t('capacity')}</dt>
          <dd className="text-right">
            {item.onRequestOnly ? t('groupSize') : `${t('passengers', { count: item.maxPassengers })}, ${t('luggage', { count: item.maxLuggage })}`}
          </dd>
        </div>
        {item.examples && (
          <div className="flex justify-between gap-6 border-b border-line py-2.5">
            <dt className="text-muted">{t('examples')}</dt>
            <dd className="text-right">
              {item.examples} {t('orSimilar')}
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-6 flex flex-wrap items-center gap-8">
        {item.onRequestOnly ? (
          <Link href={{ pathname: '/fleet/[class]', params: { class: fleetSlug(item.code, locale) } }} className="link-arrow text-royal-500">
            {t('requestQuote')} <Icon name="arrow" size={18} />
          </Link>
        ) : (
          <button
            type="button"
            className="link-arrow text-royal-500"
            onClick={() => {
              saveDraft({ classCode: item.code });
              router.push('/booking');
            }}
          >
            {t('choose')} <Icon name="arrow" size={18} />
          </button>
        )}
        {!item.onRequestOnly && (
          <Link href={{ pathname: '/fleet/[class]', params: { class: fleetSlug(item.code, locale) } }} className="link-arrow text-muted">
            {t('details')}
          </Link>
        )}
      </div>
    </>
  );
}

function Entry({ item, index, active, onActive }: { item: FleetClass; index: number; active: boolean; onActive: (i: number) => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { margin: '-48% 0px -48% 0px' });
  useEffect(() => {
    if (inView) onActive(index);
  }, [inView, index, onActive]);
  return (
    <li ref={ref} className="relative flex min-h-[70vh] flex-col justify-center pl-6">
      {/* A rule marks the current class; text keeps full contrast. */}
      <span aria-hidden="true" className={`absolute inset-y-[18%] left-0 w-0.5 origin-top bg-royal-500 transition-transform duration-700 ease-out-expo ${active ? 'scale-y-100' : 'scale-y-0'}`} />
      <h3 className="h2">{item.name}</h3>
      <Specs item={item} />
    </li>
  );
}

/**
 * Desktop: the classes scroll past on the left while the photograph on the right
 * stays in place and is wiped to the next one. Small screens: a simple stack.
 */
export function FleetShowcase({ classes }: { classes: FleetClass[] }) {
  const t = useTranslations('site.fleet');
  const photoNote = useTranslations('site.hero')('photo');
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const onActive = useCallback((i: number) => setActive(i), []);

  if (!classes.length) return <p className="wrap lead">{t('none')}</p>;
  const current = classes[Math.min(active, classes.length - 1)]!;

  return (
    <div className="wrap">
      <div className="hidden gap-16 lg:grid lg:grid-cols-[minmax(0,26rem)_1fr]">
        <ul>
          {classes.map((item, i) => (
            <Entry key={item.code} item={item} index={i} active={i === active} onActive={onActive} />
          ))}
        </ul>
        <div>
          <div className="sticky top-[4.5rem] flex h-[calc(100vh-4.5rem)] items-center">
            <div className="relative aspect-[4/3] max-h-[78vh] w-full overflow-hidden">
              <AnimatePresence initial={false}>
                <motion.div key={current.code} className="absolute inset-0" initial={reduced ? { opacity: 0 } : { clipPath: 'inset(100% 0 0 0)' }} animate={reduced ? { opacity: 1 } : { clipPath: 'inset(0% 0 0 0)' }} exit={{ opacity: 1, transition: { duration: 0.9 } }} transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}>
                  <motion.div className="size-full" initial={reduced ? false : { scale: 1.15 }} animate={{ scale: 1 }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}>
                    <Frame src={current.photo} alt={current.name} label={current.name} sizes="(min-width: 1024px) 65vw, 100vw" className="size-full" note={photoNote} />
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      <ul className="space-y-16 lg:hidden">
        {classes.map((item) => (
          <li key={item.code}>
            <Frame src={item.photo} alt={item.name} label={item.name} className="aspect-[4/3]" note={photoNote} />
            <h3 className="h2 mt-5">{item.name}</h3>
            <Specs item={item} />
          </li>
        ))}
      </ul>
    </div>
  );
}
