'use client';

import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '../../ui/icon';

const STEPS = [
  { key: 'route', icon: 'route' },
  { key: 'price', icon: 'car' },
  { key: 'confirm', icon: 'shield' },
  { key: 'ride', icon: 'navigation' },
] as const satisfies readonly { key: string; icon: IconName }[];

/** Abstract scene per step – deliberately without invented numbers. */
function Scene({ step }: { step: number }) {
  const reduced = useReducedMotion();
  const draw = { initial: { pathLength: reduced ? 1 : 0 }, animate: { pathLength: 1 }, transition: { duration: 1.4, ease: [0.65, 0, 0.35, 1] as const } };
  return (
    <svg viewBox="0 0 400 400" className="size-full" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} stroke="#fff" strokeOpacity="0.06">
          <path d={`M0 ${i * 50}H400`} />
          <path d={`M${i * 50} 0V400`} />
        </g>
      ))}
      {step === 0 && (
        <g>
          <motion.path d="M70 320C70 230 190 250 190 180S330 140 330 70" fill="none" stroke="#5a7df7" strokeWidth="6" strokeLinecap="round" {...draw} />
          <circle cx="70" cy="320" r="14" fill="#fff" />
          <motion.circle cx="330" cy="70" r="14" fill="#2454f4" stroke="#fff" strokeWidth="4" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.1, type: 'spring', stiffness: 200, damping: 18 }} />
        </g>
      )}
      {step === 1 &&
        [0, 1, 2].map((i) => (
          <motion.g key={i} initial={{ opacity: 0, x: reduced ? 0 : 60 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.14, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
            <rect x="50" y={80 + i * 85} width="300" height="70" rx="16" fill={i === 1 ? '#2454f4' : '#fff'} fillOpacity={i === 1 ? 1 : 0.08} />
            <rect x="72" y={100 + i * 85} width={110 - i * 10} height="10" rx="5" fill="#fff" />
            <rect x="72" y={120 + i * 85} width="70" height="8" rx="4" fill="#fff" fillOpacity="0.45" />
            <rect x="270" y={106 + i * 85} width="56" height="16" rx="8" fill="#fff" fillOpacity="0.8" />
          </motion.g>
        ))}
      {step === 2 && (
        <g>
          <motion.circle cx="200" cy="200" r="110" fill="none" stroke="#2454f4" strokeWidth="10" {...draw} />
          <motion.path d="M150 205l35 35 70-78" fill="none" stroke="#fff" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.9, duration: 0.6 }} />
        </g>
      )}
      {step === 3 && (
        <g>
          <path d="M40 300C120 300 110 110 210 120S300 240 360 90" fill="none" stroke="#fff" strokeOpacity="0.2" strokeWidth="10" strokeLinecap="round" />
          <motion.path d="M40 300C120 300 110 110 210 120S300 240 360 90" fill="none" stroke="#5a7df7" strokeWidth="10" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: reduced ? 0.7 : [0, 0.85] }} transition={{ duration: 3, ease: 'easeInOut' }} />
          <motion.circle r="16" fill="#fff" initial={{ offsetDistance: '0%' }} animate={{ offsetDistance: reduced ? '70%' : '85%' }} transition={{ duration: 3, ease: 'easeInOut' }} style={{ offsetPath: 'path("M40 300C120 300 110 110 210 120S300 240 360 90")' }} />
        </g>
      )}
    </svg>
  );
}

function Step({ index, onActive }: { index: number; onActive: (i: number) => void }) {
  const t = useTranslations('site.process.steps');
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { margin: '-45% 0px -45% 0px' });
  const step = STEPS[index]!;
  useEffect(() => {
    if (inView) onActive(index);
  }, [inView, index, onActive]);
  return (
    <li ref={ref} className="relative flex gap-5 border-l border-white/15 py-8 pl-7 lg:min-h-[46vh] lg:flex-col lg:justify-center">
      <span className={`absolute -left-[5px] top-11 size-[9px] rounded-full transition-colors lg:top-1/2 ${inView ? 'bg-royal-300' : 'bg-white/25'}`} />
      <div>
        <p className="flex items-center gap-3 text-xs font-extrabold tracking-[0.2em] text-royal-300">
          <Icon name={step.icon} size={18} />
          0{index + 1}
        </p>
        <h3 className="mt-3 text-2xl font-bold md:text-3xl">{t(`${step.key}.title`)}</h3>
        <p className="mt-3 max-w-md leading-relaxed text-white/70">{t(`${step.key}.text`)}</p>
      </div>
    </li>
  );
}

export function ProcessStory() {
  const [active, setActive] = useState(0);
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <div className="hidden lg:block">
        <div className="sticky top-28 aspect-square max-h-[68vh] w-full overflow-hidden rounded-xl bg-[radial-gradient(100%_100%_at_30%_20%,#1c2e55,#0d1629)]">
          <AnimatePresence mode="wait">
            <motion.div key={active} className="size-full" initial={{ opacity: 0, scale: 0.96, filter: 'blur(10px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
              <Scene step={active} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <ol>
        {STEPS.map((s, i) => (
          <Step key={s.key} index={i} onActive={setActive} />
        ))}
      </ol>
    </div>
  );
}
