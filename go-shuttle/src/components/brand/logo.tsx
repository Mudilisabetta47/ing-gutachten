/**
 * PROVISIONAL mark and wordmark. The official GO-SHUTTLE logo file was not
 * supplied; replace the paths in `Mark` (and public/icons) when it is.
 */
export function Mark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="11" fill="#2454F4" />
      {/* A "G" drawn as a route that ends in a forward arrow. */}
      <path d="M27.5 13.2A10 10 0 1 0 29.8 22H20.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <path d="m24.6 17.6 5.4 4.4-5.4 4.4" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ inverted = false, className = '' }: { inverted?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark />
      <span className={`text-[1.06rem] font-extrabold tracking-[0.06em] ${inverted ? 'text-white' : 'text-navy-900'}`}>
        GO<span className={inverted ? 'text-royal-300' : 'text-royal-500'}>–</span>SHUTTLE
      </span>
    </span>
  );
}
