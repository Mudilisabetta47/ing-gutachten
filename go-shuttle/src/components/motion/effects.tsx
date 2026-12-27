'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { magnetic, onScrollFrame, windowFrame } from './scroll-fx';

/** Wraps a button or link so that it leans towards the pointer. */
export function Magnetic({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => (ref.current ? magnetic(ref.current) : undefined), []);
  return (
    <span ref={ref} data-magnetic className={`inline-block transition-transform duration-500 ease-out-expo ${className}`}>
      {children}
    </span>
  );
}

/** Its content widens from a framed window to full bleed while scrolling in. */
export function ScrollWindow({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? onScrollFrame(ref.current, windowFrame) : undefined), []);
  return (
    <div ref={ref} data-window className={className}>
      {children}
    </div>
  );
}
