import Image from 'next/image';

/**
 * A photograph, or – until one exists – a calm typographic panel carrying the
 * same information. Never a drawn stand-in that pretends to be a picture.
 */
export function Frame({
  src,
  alt,
  label,
  sizes = '100vw',
  priority,
  className = '',
  position = 'center',
  note,
}: {
  src: string | null;
  alt: string;
  label?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  position?: string;
  /** Small caption over a photograph, e.g. that it is illustrative. */
  note?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-navy-900 ${className}`}>
      {src ? (
        <>
          <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" style={{ objectPosition: position }} />
          {note && <span className="absolute bottom-0 right-0 bg-navy-900/70 px-2.5 py-1 text-xs text-white">{note}</span>}
        </>
      ) : (
        <div aria-hidden="true" className="absolute inset-0 flex items-end justify-between gap-4 p-5 md:p-8">
          <span className="text-[clamp(1.75rem,4vw,4rem)] font-medium leading-none tracking-[-0.035em] text-white/45">{label ?? 'GO-SHUTTLE'}</span>
          <span className="mb-1 h-px flex-1 bg-white/15" />
        </div>
      )}
    </div>
  );
}
