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
}: {
  src: string | null;
  alt: string;
  label?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  position?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-navy-900 ${className}`}>
      {src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" style={{ objectPosition: position }} />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 flex items-end justify-between gap-4 p-5 md:p-8">
          <span className="text-[clamp(1.75rem,4vw,4rem)] font-medium leading-none tracking-[-0.035em] text-white/20">{label ?? 'GO-SHUTTLE'}</span>
          <span className="mb-1 h-px flex-1 bg-white/15" />
        </div>
      )}
    </div>
  );
}
