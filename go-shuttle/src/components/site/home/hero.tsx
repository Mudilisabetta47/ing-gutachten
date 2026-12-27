'use client';

import { motion, useScroll, useTransform } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import type { GeoPoint } from '@/server/db/schema';
import { AddressInput } from '../../booking/address-input';
import { saveDraft } from '../../booking/draft';
import { SplitHeading } from '../../motion/reveal';
import { Icon } from '../../ui/icon';
import { getImageProps } from 'next/image';

/**
 * Full-bleed photograph (or film). Scrolling turns the edge-to-edge image into
 * a framed picture while the headline drifts upwards.
 */
export function Hero({ videoUrl, imageUrl, mobileImageUrl }: { videoUrl: string | null; imageUrl: string | null; mobileImageUrl: string | null }) {
  const t = useTranslations('site.hero');
  const ref = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const clipPath = useTransform(scrollYProgress, [0, 0.55], ['inset(0% 0% 0% 0%)', 'inset(6% 3.5% 4% 3.5%)']);
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 1.08]);
  const copyY = useTransform(scrollYProgress, [0, 1], ['0%', '-22%']);

  useEffect(() => {
    if (!reduced) void video.current?.play().catch(() => {});
  }, [reduced]);

  return (
    <div className="bg-white">
      <section ref={ref} className="relative">
        <motion.div className="on-dark relative flex h-[82svh] min-h-[560px] flex-col justify-end overflow-hidden bg-navy-950 text-white lg:h-[calc(100svh-10.5rem)] lg:min-h-[540px]" style={reduced ? undefined : { clipPath }}>
          <motion.div className="absolute inset-0" style={reduced ? undefined : { y: imageY, scale: imageScale }}>
            {/* CSS, so the picture opens before hydration and never for reduced motion. */}
            <div className="hero-open absolute inset-0">
              {videoUrl ? (
                <video ref={video} className="size-full object-cover" src={videoUrl} poster={imageUrl ?? undefined} muted loop playsInline preload="metadata" aria-hidden="true" />
              ) : imageUrl ? (
                <Photograph src={imageUrl} mobileSrc={mobileImageUrl ?? imageUrl} alt={t('alt')} />
              ) : null}
            </div>
          </motion.div>
          {/* Legibility shade for type over photography. */}
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_17_32/0.82),rgb(10_17_32/0.15)_55%,rgb(10_17_32/0.45))]" />
          <motion.div className="wrap relative pb-8 md:pb-10" style={reduced ? undefined : { y: copyY }}>
            <h1 className="display">
              <SplitHeading as="p" text={t('line1')} immediate blur delay={0.35} />
              <SplitHeading as="p" text={t('line2')} immediate blur delay={0.5} />
            </h1>
          </motion.div>
          <div className="wrap relative grid gap-6 pb-8 md:grid-cols-[minmax(0,34rem)_1fr] md:items-end md:pb-10">
            <p className="text-lg leading-snug text-white/85 md:text-xl">{t('sub')}</p>
            {(imageUrl || videoUrl) && <p className="hidden justify-self-end text-xs text-white/55 md:block">{t('photo')}</p>}
          </div>
        </motion.div>
      </section>
      <div className="wrap relative z-10 pt-1">
        <QuickBooking />
      </div>
    </div>
  );
}

/** Wide crop for desktops, tall crop for phones. */
function Photograph({ src, mobileSrc, alt }: { src: string; mobileSrc: string; alt: string }) {
  const { props: wide } = getImageProps({ src, alt, sizes: '100vw', width: 2400, height: 1600 });
  const { props: tall } = getImageProps({ src: mobileSrc, alt, sizes: '100vw', width: 1200, height: 1600 });
  return (
    <picture>
      <source media="(max-width: 767px)" srcSet={tall.srcSet} sizes="100vw" />
      <img {...wide} alt={alt} loading="eager" fetchPriority="high" className="size-full object-cover" />
    </picture>
  );
}

const cell = 'block min-w-0 border-line px-4 py-3 focus-within:bg-mist [&_.input]:min-h-9 [&_.input]:border-0 [&_.input]:bg-transparent [&_.input]:px-0 [&_.input]:font-medium [&_.input]:focus:ring-0 [&_.input.pl-10]:pl-7 [&_svg.absolute]:left-0 [&_.label]:mb-0 [&_.label]:text-muted';

function QuickBooking() {
  const t = useTranslations('site.quick');
  const router = useRouter();
  const [mode, setMode] = useState<'one_way' | 'hourly'>('one_way');
  const [pickup, setPickup] = useState<GeoPoint | null>(null);
  const [dropoff, setDropoff] = useState<GeoPoint | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [passengers, setPassengers] = useState(1);
  const [hours, setHours] = useState(4);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    saveDraft({ tripType: mode, pickup, dropoff: mode === 'hourly' ? null : dropoff, date, time, passengers, durationHours: mode === 'hourly' ? hours : undefined });
    router.push('/booking');
  };

  return (
    <form onSubmit={submit} aria-label={t('title')}>
      <div className="flex gap-7" role="group" aria-label={t('title')}>
        {(['one_way', 'hourly'] as const).map((value) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={`relative py-3 text-[0.95rem] font-medium transition-colors ${mode === value ? 'text-navy-900' : 'text-muted hover:text-navy-900'}`}>
            {value === 'one_way' ? t('oneWay') : t('hourly')}
            {mode === value && <motion.span layoutId="quick-tab" className="absolute inset-x-0 -bottom-px h-0.5 bg-royal-500" />}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 border border-navy-900 lg:grid-cols-[1.4fr_1.4fr_1fr_0.8fr_0.6fr_auto]">
        <div className={`${cell} col-span-2 border-b lg:col-span-1 lg:border-b-0 lg:border-r`}>
          <AddressInput label={t('from')} placeholder={t('from')} value={pickup} onChange={(p) => setPickup(p)} />
        </div>
        {mode === 'one_way' ? (
          <div className={`${cell} col-span-2 border-b lg:col-span-1 lg:border-b-0 lg:border-r`}>
            <AddressInput label={t('to')} placeholder={t('to')} icon="flag" value={dropoff} onChange={(p) => setDropoff(p)} />
          </div>
        ) : (
          <label className={`${cell} col-span-2 border-b lg:col-span-1 lg:border-b-0 lg:border-r`}>
            <span className="label">{t('duration')}</span>
            <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
              {[3, 4, 5, 6, 8, 10, 12].map((h) => (
                <option key={h} value={h}>
                  {h} h
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={`${cell} border-r`}>
          <span className="label">{t('date')}</span>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className={`${cell} lg:border-r`}>
          <span className="label">{t('time')}</span>
          <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className={`${cell} border-r border-t lg:border-t-0`}>
          <span className="label">{t('passengers')}</span>
          <select className="input" value={passengers} onChange={(e) => setPassengers(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="group flex min-h-16 items-center justify-center gap-4 border-t border-royal-500 bg-royal-500 px-8 text-[0.95rem] font-medium text-white transition-colors hover:bg-royal-600 lg:border-t-0">
          {t('cta')}
          <Icon name="arrow" size={18} className="transition-transform duration-500 ease-out-expo group-hover:translate-x-1.5" />
        </button>
      </div>
    </form>
  );
}
