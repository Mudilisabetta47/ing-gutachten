import type { ReactNode } from 'react';
import { Frame } from '../media/frame';
import { Parallax } from '../motion/parallax';
import { SplitHeading } from '../motion/reveal';

/** Opening of a sub page: photograph edge to edge, headline set on its lower edge. */
export function PageHero({ title, lead, children, image, compact }: { title: string; lead?: string; children?: ReactNode; image?: string | null; compact?: boolean }) {
  return (
    <section className="on-dark relative isolate flex flex-col justify-end overflow-hidden bg-navy-900 text-white">
      {image && (
        <>
          <Parallax amount={8} className="!absolute inset-0 -z-20">
            <Frame src={image} alt="" priority className="size-full" />
          </Parallax>
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(10_17_32/0.88),rgb(10_17_32/0.2)_60%,rgb(10_17_32/0.5))]" />
        </>
      )}
      <div className={`wrap pb-10 pt-36 md:pb-14 ${image ? 'min-h-[72svh] content-end' : compact ? '' : 'md:pt-48'}`}>
        <SplitHeading as="h1" text={title} immediate className="h1 max-w-5xl" />
        <div className="mt-8 grid gap-6 border-t border-white/25 pt-6 lg:grid-cols-[minmax(0,40rem)_1fr] lg:items-start">
          {lead ? <p className="text-lg leading-relaxed text-white/80">{lead}</p> : <span />}
          {children && <div className="flex flex-wrap gap-3 lg:justify-self-end">{children}</div>}
        </div>
      </div>
    </section>
  );
}
