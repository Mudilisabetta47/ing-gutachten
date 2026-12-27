import type { ReactNode } from 'react';
import { SplitHeading } from '../motion/reveal';
import { VehicleArt, type Silhouette } from '../brand/vehicle-art';
import { Motif, type MotifName } from './motif';

/** Dark opening section of sub pages; the header sits transparently on top. */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  silhouette,
  motif,
  image,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  children?: ReactNode;
  silhouette?: Silhouette;
  motif?: MotifName;
  /** Licensed photograph under /public/media, shown instead of the illustration. */
  image?: string | null;
}) {
  return (
    <section className="on-dark relative isolate overflow-hidden bg-navy-950 pb-16 pt-32 text-white md:pb-24 md:pt-40">
      <div aria-hidden="true" className="absolute inset-0 -z-20 bg-[radial-gradient(90%_100%_at_85%_10%,#22366a_0%,#101b30_45%,#090f1d_80%)]" />
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-45" />
      )}
      {motif && !image && <Motif name={motif} className="absolute inset-y-0 right-0 -z-10 h-full w-full opacity-70 md:w-2/3" />}
      <div className="wrap grid items-end gap-10 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <SplitHeading as="h1" text={title} immediate className="h1 mt-4" />
          {lead && <p className="lead mt-6 max-w-2xl">{lead}</p>}
          {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
        </div>
        {silhouette && !image && (
          <div className="pointer-events-none -mb-6 lg:-mr-10">
            <VehicleArt type={silhouette} className="w-full" />
          </div>
        )}
      </div>
    </section>
  );
}
