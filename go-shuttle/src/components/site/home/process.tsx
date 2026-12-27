'use client';

import { motion, useScroll, useSpring } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

const STEPS = ['route', 'price', 'confirm', 'ride'] as const;

/** Four steps under a single line that fills as the section is scrolled. */
export function Process() {
  const t = useTranslations('site.process.steps');
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.55'] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  return (
    <div ref={ref}>
      <div className="h-px bg-white/20">
        <motion.div className="h-px origin-left bg-white" style={{ scaleX: reduced ? 1 : fill }} />
      </div>
      <ol className="grid gap-x-10 gap-y-12 pt-8 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((key, i) => (
          <li key={key}>
            <span className="text-sm text-white/55">{i + 1}</span>
            <h3 className="h3 mt-6">{t(`${key}.title`)}</h3>
            <p className="mt-3 leading-relaxed text-white/65">{t(`${key}.text`)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
