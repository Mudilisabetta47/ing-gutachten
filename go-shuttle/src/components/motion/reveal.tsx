'use client';

import { motion } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import type { ReactNode } from 'react';

const EASE = [0.16, 1, 0.3, 1] as const;

/** Quiet rise-and-fade when an element scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  y = 20,
  className,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: 'div' | 'li' | 'section' | 'span' | 'article';
}) {
  const reduced = useReducedMotion();
  const Tag = motion[as];
  return (
    <Tag className={className} data-reveal initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={reduced ? { duration: 0 } : { duration: 1, delay, ease: EASE }}>
      {children}
    </Tag>
  );
}

/** Line-mask reveal for headlines, word by word. Screen readers get the plain string. */
export function SplitHeading({
  text,
  as = 'h2',
  className,
  delay = 0,
  immediate = false,
  blur = false,
}: {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  delay?: number;
  immediate?: boolean;
  /** Words also come into focus; reserve for the largest headline. */
  blur?: boolean;
}) {
  const reduced = useReducedMotion();
  const Tag = motion[as];
  const words = text.split(' ');
  return (
    <Tag
      className={className}
      initial="hidden"
      {...(immediate ? { animate: 'shown' } : { whileInView: 'shown', viewport: { once: true, amount: 0.4 } })}
      transition={{ staggerChildren: 0.045, delayChildren: delay }}
    >
      <span className="sr-only">{text}</span>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} aria-hidden="true" className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] align-bottom">
          <motion.span data-reveal className="inline-block" variants={{ hidden: { y: '115%', ...(blur && { filter: 'blur(14px)' }) }, shown: { y: '0%', ...(blur && { filter: 'blur(0px)' }) } }} transition={reduced ? { duration: 0 } : { duration: 1.1, ease: EASE }}>
            {word}
            {i < words.length - 1 ? '\u00a0' : ''}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
