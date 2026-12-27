'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef } from 'react';

/**
 * A paragraph that brightens word by word, scrubbed by GSAP ScrollTrigger.
 * The text is fully visible without JavaScript or with reduced motion.
 */
export function ScrollStatement({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia(ref);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo('[data-word]', { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top 85%', end: 'bottom 45%', scrub: 0.3 } });
    });
    return () => media.revert();
  }, [text]);

  return (
    <p ref={ref} className="h2 max-w-5xl !leading-[1.18]">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <span key={i} data-word>
            {word}{' '}
          </span>
        ))}
      </span>
    </p>
  );
}
