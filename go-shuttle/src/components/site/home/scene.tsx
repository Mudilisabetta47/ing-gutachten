'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { Magnetic } from '@/components/motion/effects';
import { MaskReveal } from '@/components/motion/parallax';
import { Reveal } from '@/components/motion/reveal';
import { onScrollFrame, sceneFrame } from '@/components/motion/scroll-fx';
import { Icon } from '@/components/ui/icon';
import { Link } from '@/i18n/navigation';

export type Act = { image: string; mobileImage?: string; title: string; text: string };

const SHADE = 'bg-[linear-gradient(to_top,rgb(10_17_32/0.92),rgb(10_17_32/0.35)_42%,rgb(10_17_32/0)_70%)]';

/**
 * The drive told in acts. Large screens pin the stage and let scrolling direct
 * it; small screens and reduced motion get the same acts as a calm sequence.
 */
export function Scene({ acts, label, cta, note }: { acts: Act[]; label: string; cta: string; note: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const stop = onScrollFrame(ref.current, sceneFrame);
    return () => {
      stop();
      delete document.documentElement.dataset.immersive;
    };
  }, []);

  return (
    <section className="on-dark bg-navy-950 text-white" aria-label={label}>
      <div ref={ref} data-scene className="relative hidden motion-safe:lg:block" style={{ height: `${acts.length * 115}svh` }}>
        <div data-stage className="sticky top-0 h-svh overflow-hidden">
          {acts.map((act, i) => (
            <div key={act.image} data-layer className="absolute inset-0" style={i ? { visibility: 'hidden' } : undefined}>
              <div className="absolute inset-0">
                <Image src={act.image} alt="" fill sizes="100vw" className="object-cover" />
              </div>
            </div>
          ))}
          <div aria-hidden="true" data-shade className="absolute inset-0 bg-navy-950 opacity-0" />
          <div aria-hidden="true" className={`absolute inset-0 ${SHADE}`} />
          <div className="wrap absolute inset-x-0 bottom-0 pb-12">
            <div className="grid items-end">
              {acts.map((act, i) => (
                <div key={act.image} data-text className="col-start-1 row-start-1 max-w-3xl" style={i ? { opacity: 0 } : undefined}>
                  <h2 className="h1">{act.title}</h2>
                  <p className="mt-5 max-w-xl text-lg leading-snug text-white/85 md:text-xl">{act.text}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 flex items-center justify-between gap-8 border-t border-white/20 pt-5">
              <div aria-hidden="true" className="flex max-w-md flex-1 gap-2">
                {acts.map((act) => (
                  <span key={act.image} className="h-0.5 flex-1 overflow-hidden bg-white/20">
                    <span data-bar className="block h-full origin-left bg-white" style={{ transform: 'scaleX(0)' }} />
                  </span>
                ))}
              </div>
              <span className="text-xs text-white/55">{note}</span>
              <Magnetic>
                <Link href="/booking" className="btn btn-light">
                  {cta} <Icon name="arrow" size={18} />
                </Link>
              </Magnetic>
            </div>
          </div>
        </div>
      </div>

      <div data-scene-stack className="motion-safe:lg:hidden">
        {acts.map((act) => (
          <article key={act.image}>
            <MaskReveal>
              <div className="relative aspect-[4/5] sm:aspect-[16/10]">
                <Image src={act.mobileImage ?? act.image} alt="" fill sizes="100vw" className="object-cover" />
              </div>
            </MaskReveal>
            <Reveal className="wrap pb-12 pt-6">
              <h2 className="h2">{act.title}</h2>
              <p className="mt-3 max-w-xl leading-relaxed text-white/80">{act.text}</p>
            </Reveal>
          </article>
        ))}
        <div className="wrap flex flex-wrap items-center justify-between gap-4 pb-12">
          <Link href="/booking" className="btn btn-light">
            {cta} <Icon name="arrow" size={18} />
          </Link>
          <span className="text-xs text-white/55">{note}</span>
        </div>
      </div>
    </section>
  );
}
