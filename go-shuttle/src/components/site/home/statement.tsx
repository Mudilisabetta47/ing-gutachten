'use client';

import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useRef } from 'react';

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return <motion.span style={{ opacity }}>{children} </motion.span>;
}

/** A paragraph that brightens word by word as it is scrolled through. */
export function ScrollStatement({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] });
  const words = text.split(' ');
  return (
    <p ref={ref} className="h2 max-w-5xl !leading-[1.18]">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, i) =>
          reduced ? (
            `${word} `
          ) : (
            <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
              {word}
            </Word>
          ),
        )}
      </span>
    </p>
  );
}
