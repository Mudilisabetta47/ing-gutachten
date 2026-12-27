'use client';

import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { saveDraft } from '../booking/draft';
import { VehicleArt, type Silhouette } from '../brand/vehicle-art';
import { Icon } from '../ui/icon';

export type FleetClass = {
  code: string;
  name: string;
  description: string;
  examples: string;
  silhouette: Silhouette;
  maxPassengers: number;
  maxLuggage: number;
};

function ClassCard({ item, index, total }: { item: FleetClass; index: number; total: number }) {
  const t = useTranslations('site.fleet');
  const router = useRouter();
  return (
    <article className="relative flex h-full w-[86vw] shrink-0 snap-center flex-col overflow-hidden rounded-xl bg-[radial-gradient(130%_90%_at_50%_100%,#203359_0%,#131f38_45%,#0d1629_100%)] p-6 text-white md:w-[640px] md:p-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold tracking-[0.2em] text-royal-300">
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </p>
          <h3 className="mt-2 text-3xl font-bold md:text-4xl">{item.name}</h3>
        </div>
      </div>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70 md:text-base">{item.description}</p>
      <div className="my-4 flex flex-1 items-center">
        <motion.div className="w-full" initial={{ opacity: 0, x: 60 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}>
          <VehicleArt type={item.silhouette} className="w-full" />
        </motion.div>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md bg-white/10 text-sm">
        <div className="flex items-center gap-2.5 bg-navy-900/80 p-3">
          <dt className="sr-only">{t('passengers', { count: item.maxPassengers })}</dt>
          <Icon name="users" className="text-royal-300" />
          <dd className="font-bold">{t('passengers', { count: item.maxPassengers })}</dd>
        </div>
        <div className="flex items-center gap-2.5 bg-navy-900/80 p-3">
          <dt className="sr-only">{t('luggage', { count: item.maxLuggage })}</dt>
          <Icon name="luggage" className="text-royal-300" />
          <dd className="font-bold">{t('luggage', { count: item.maxLuggage })}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-white/55">
          {item.examples && (
            <>
              {t('examples')}: {item.examples} {t('orSimilar')}
            </>
          )}
        </p>
        <button
          type="button"
          className="btn btn-light btn-sm"
          onClick={() => {
            saveDraft({ classCode: item.code });
            router.push('/booking');
          }}
        >
          {t('choose')}
        </button>
      </div>
    </article>
  );
}

/**
 * Desktop: the section pins and vertical scrolling travels through the classes.
 * Touch / small screens / reduced motion: a native snap carousel.
 */
export function FleetShowcase({ classes }: { classes: FleetClass[] }) {
  const t = useTranslations('site.fleet');
  const section = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [wide, setWide] = useState(false);
  const [distance, setDistance] = useState(0);
  const [current, setCurrent] = useState(0);
  const pinned = wide && !reduced && classes.length > 1;

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px) and (min-height: 640px)');
    const update = () => setWide(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!pinned) return;
    const measure = () => setDistance(Math.max(0, (track.current?.scrollWidth ?? 0) - (track.current?.parentElement?.clientWidth ?? 0)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [pinned]);

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });
  const x = useTransform(smooth, (p) => -p * distance);
  useMotionValueEvent(scrollYProgress, 'change', (p) => setCurrent(Math.round(p * (classes.length - 1))));

  if (!classes.length) return <p className="wrap lead">{t('none')}</p>;

  return (
    <div ref={section} style={pinned ? { height: `${classes.length * 70}vh` } : undefined}>
      <div className={pinned ? 'sticky top-0 flex h-screen flex-col justify-center overflow-hidden pt-16' : ''}>
        {pinned ? (
          <motion.div ref={track} style={{ x }} className="flex h-[min(640px,76vh)] w-max gap-6 pl-[max(2rem,calc((100vw-1240px)/2+2rem))] pr-[max(2rem,calc((100vw-1240px)/2+2rem))]">
            {classes.map((item, i) => (
              <ClassCard key={item.code} item={item} index={i} total={classes.length} />
            ))}
          </motion.div>
        ) : (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 md:px-8" tabIndex={0} role="region" aria-label={t('title')}>
            {classes.map((item, i) => (
              <ClassCard key={item.code} item={item} index={i} total={classes.length} />
            ))}
          </div>
        )}
        {pinned && (
          <div className="wrap mt-6 flex gap-2" aria-hidden="true">
            {classes.map((c, i) => (
              <span key={c.code} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= current ? 'bg-royal-500' : 'bg-line'}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
