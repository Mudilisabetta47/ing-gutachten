'use client';

import { motion, useInView, useScroll, useTransform } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useRef, type ReactNode } from 'react';

/** The child drifts slower than the page while the window reveals it. */
export function Parallax({ children, amount = 10, className = '' }: { children: ReactNode; amount?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${amount}%`, `${amount}%`]);
  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <motion.div className="absolute inset-x-0" style={reduced ? { top: 0, bottom: 0 } : { y, top: `-${amount}%`, bottom: `-${amount}%` }}>
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Uncovers its content with a mask that opens upwards. The unmasked wrapper is
 * what gets observed: a fully clipped element never counts as being in view.
 */
export function MaskReveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.15 });
  return (
    <div ref={ref} className={className}>
      <motion.div
        className="size-full"
        data-reveal
        data-mask
        initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
        animate={{ clipPath: inView ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)' }}
        transition={reduced ? { duration: 0 } : { duration: 1.2, delay, ease: [0.76, 0, 0.24, 1] }}
      >
        {children}
      </motion.div>
    </div>
  );
}
