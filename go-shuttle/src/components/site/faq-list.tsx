'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useId, useState } from 'react';
import { Icon } from '../ui/icon';

export function FaqList({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map(([q, a], i) => {
        const expanded = open === i;
        return (
          <li key={q}>
            <h3>
              <button type="button" className="flex w-full items-center justify-between gap-6 py-5 text-left text-base font-bold md:text-lg" aria-expanded={expanded} aria-controls={`${id}-${i}`} id={`${id}-h${i}`} onClick={() => setOpen(expanded ? null : i)}>
                {q}
                <span className={`grid size-8 shrink-0 place-items-center rounded-full border transition-all duration-500 ${expanded ? 'rotate-45 border-royal-500 bg-royal-500 text-white' : 'border-line'}`}>
                  <Icon name="plus" size={16} />
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div id={`${id}-${i}`} role="region" aria-labelledby={`${id}-h${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                  <p className="max-w-2xl pb-6 leading-relaxed text-muted">{a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
