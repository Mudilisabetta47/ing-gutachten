'use client';

import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

/** Motion skips transform and layout animations for users who ask for less movement. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
