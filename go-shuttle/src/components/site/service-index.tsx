'use client';

import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import Image from 'next/image';
import { useState, type PointerEvent } from 'react';
import { Link } from '@/i18n/navigation';
import { Icon } from '../ui/icon';

export type ServiceRow = { slug: string; title: string; teaser: string; photo: string | null };

/** Typographic index of services. With a mouse, a photograph follows the pointer. */
export function ServiceIndex({ items }: { items: ServiceRow[] }) {
  const reduced = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 180, damping: 24, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 180, damping: 24, mass: 0.6 });

  const move = (e: PointerEvent<HTMLUListElement>) => {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    x.set(e.clientX - box.left);
    y.set(e.clientY - box.top);
  };
  const preview = hover != null ? items[hover]?.photo : null;

  return (
    <div className="relative">
      <ul className="border-t border-navy-900" onPointerMove={move} onPointerLeave={() => setHover(null)}>
        {items.map((item, i) => (
          <li key={item.slug} className="border-b border-line">
            <Link
              href={{ pathname: '/services/[slug]', params: { slug: item.slug } }}
              className="group grid items-center gap-x-8 gap-y-1 py-5 md:grid-cols-[1.15fr_1fr_auto] md:py-7"
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                const box = e.currentTarget.closest('ul')!.getBoundingClientRect();
                // Start at the pointer instead of gliding in from a corner.
                if (hover == null) {
                  sx.jump(e.clientX - box.left);
                  sy.jump(e.clientY - box.top);
                }
                setHover(i);
              }}
            >
              <span className="text-[clamp(1.5rem,3vw,2.6rem)] font-medium leading-tight tracking-[-0.028em] transition-transform duration-700 ease-out-expo group-hover:translate-x-3 group-focus-visible:translate-x-3">{item.title}</span>
              <span className="max-w-md text-[0.95rem] leading-snug text-muted">{item.teaser}</span>
              <Icon name="arrow" size={24} className="hidden justify-self-end text-muted transition-[transform,color] duration-500 ease-out-expo group-hover:translate-x-1 group-hover:text-royal-500 md:block" />
            </Link>
          </li>
        ))}
      </ul>
      {!reduced && (
        <motion.div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-20 hidden lg:block" style={{ x: sx, y: sy }}>
          <AnimatePresence>
            {preview && (
              <motion.div key={preview} className="absolute h-56 w-80 -translate-y-1/2 translate-x-8 overflow-hidden" initial={{ clipPath: 'inset(50% 0 50% 0)' }} animate={{ clipPath: 'inset(0% 0 0% 0)' }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}>
                <Image src={preview} alt="" fill sizes="320px" className="object-cover" />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
