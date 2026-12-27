'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import type { GeoPoint } from '@/server/db/schema';
import { AddressInput } from '../../booking/address-input';
import { saveDraft } from '../../booking/draft';
import { VehicleArt } from '../../brand/vehicle-art';
import { SplitHeading } from '../../motion/reveal';
import { Magnetic } from '../../motion/magnetic';
import { Icon } from '../../ui/icon';

export function Hero({ videoUrl, posterUrl }: { videoUrl: string | null; posterUrl: string | null }) {
  const t = useTranslations('site.hero');
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      void video.current?.play().catch(() => {});
      // Opening sequence: the car emerges from the dark, the rim light draws it.
      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
      intro
        .from('.hero-car', { x: 120, opacity: 0, duration: 1.8 })
        .fromTo('.vehicle-rim', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut' }, 0.15)
        .from('.vehicle-beam', { opacity: 0, scale: 0.2, transformOrigin: 'right center', duration: 1.2 }, 1.1)
        .fromTo('.vehicle-sweep', { attr: { x: -200 } }, { attr: { x: 1300 }, duration: 2.4, ease: 'power1.inOut' }, 0.5);
    });
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 1024px)', () => {
      const scrub = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: 0.4 };
      gsap.to('.hero-copy', { yPercent: -18, opacity: 0.15, ease: 'none', scrollTrigger: scrub });
      gsap.to('.hero-stage', { scale: 1.09, xPercent: -5, ease: 'none', scrollTrigger: scrub });
      gsap.to('.hero-lines', { yPercent: 22, ease: 'none', scrollTrigger: scrub });
      gsap.to('.hero-shade', { opacity: 0.65, ease: 'none', scrollTrigger: scrub });
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} className="on-dark relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-navy-950 text-white lg:[@media(min-height:780px)]:sticky lg:[@media(min-height:780px)]:top-0">
      {videoUrl ? (
        <video ref={video} className="absolute inset-0 -z-20 size-full object-cover opacity-70" src={videoUrl} poster={posterUrl ?? undefined} muted loop playsInline preload="metadata" aria-hidden="true" />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 -z-20">
          <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_75%_15%,#1d2f57_0%,#101b30_40%,#090f1d_75%)]" />
          <svg className="hero-lines absolute inset-x-0 bottom-0 h-[55%] w-full opacity-40" viewBox="0 0 1200 500" preserveAspectRatio="none">
            {Array.from({ length: 13 }, (_, i) => (
              <path key={i} d={`M600 40 L${-900 + i * 250} 500`} stroke="#3b5fc9" strokeOpacity="0.28" strokeWidth="1" />
            ))}
            {[120, 190, 290, 430].map((y) => (
              <path key={y} d={`M0 ${y}H1200`} stroke="#3b5fc9" strokeOpacity="0.16" />
            ))}
          </svg>
        </div>
      )}
      <div aria-hidden="true" className="hero-shade absolute inset-0 -z-10 bg-navy-950 opacity-0" />

      <div className="wrap relative flex flex-1 flex-col pt-28 md:pt-32">
        <div className="hero-copy relative z-10 max-w-3xl">
          <p className="eyebrow">{t('eyebrow')}</p>
          <h1 className="display mt-4">
            <SplitHeading as="p" text={t('line1')} immediate delay={0.1} className="block" />
            <SplitHeading as="p" text={t('line2')} immediate delay={0.25} className="block text-royal-300" />
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/72 md:text-lg">{t('sub')}</p>
        </div>

        {!videoUrl && (
          <div className="hero-stage pointer-events-none relative -mx-5 mt-2 flex flex-1 items-end justify-end md:mx-0 lg:-mt-24">
            <div className="hero-car relative w-[112%] max-w-[860px] md:w-[78%] lg:w-[68%]">
              <VehicleArt type="limousine" className="w-full" label={t('illustration')} />
            </div>
          </div>
        )}
        {videoUrl && <div className="flex-1" />}

        <div className="relative z-10 pb-6 pt-4 md:pb-8">
          <QuickBooking />
        </div>
      </div>
    </section>
  );
}

function QuickBooking() {
  const t = useTranslations('site.quick');
  const locale = useLocale();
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
    <form onSubmit={submit} aria-label={t('title')} className="on-light rounded-xl border border-white/12 bg-white/[0.97] p-3 text-navy-900 shadow-[0_40px_90px_-30px_rgb(0_0_0/0.7)] md:p-4" lang={locale}>
      <div className="mb-3 flex gap-1" role="group" aria-label={t('title')}>
        {(['one_way', 'hourly'] as const).map((value) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors ${mode === value ? 'bg-navy-900 text-white' : 'text-muted hover:text-navy-900'}`}>
            {value === 'one_way' ? t('oneWay') : t('hourly')}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-6 items-end gap-2.5 lg:grid-cols-[1.3fr_1.3fr_0.85fr_0.65fr_0.55fr_auto]">
        <div className="col-span-6 sm:col-span-3 lg:col-span-1">
          <AddressInput label={t('from')} placeholder={t('from')} value={pickup} onChange={(p) => setPickup(p)} />
        </div>
        {mode === 'one_way' ? (
          <div className="col-span-6 sm:col-span-3 lg:col-span-1">
            <AddressInput label={t('to')} placeholder={t('to')} icon="flag" value={dropoff} onChange={(p) => setDropoff(p)} />
          </div>
        ) : (
          <label className="col-span-6 block sm:col-span-3 lg:col-span-1">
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
        <label className="col-span-3 block sm:col-span-2 lg:col-span-1">
          <span className="label">{t('date')}</span>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="col-span-3 block sm:col-span-2 lg:col-span-1">
          <span className="label">{t('time')}</span>
          <input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className="col-span-2 block lg:col-span-1">
          <span className="label">{t('passengers')}</span>
          <select className="input" value={passengers} onChange={(e) => setPassengers(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <Magnetic className="col-span-4 sm:col-span-6 lg:col-span-1" strength={0.15}>
          <button type="submit" className="btn btn-primary w-full whitespace-nowrap">
            {t('cta')}
            <Icon name="arrow" size={18} />
          </button>
        </Magnetic>
      </div>
    </form>
  );
}
