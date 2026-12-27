'use client';

import { useState } from 'react';

export type Bar = { label: string; value: number; formatted: string };

/** Single-series bar chart: one hue, one axis, tooltip on hover and focus. */
export function BarChart({ data, label, ticks }: { data: Bar[]; label: string; ticks: { value: number; formatted: string }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...ticks.map((t) => t.value), ...data.map((d) => d.value));
  return (
    <figure aria-label={label}>
      <div className="flex gap-3">
        <div aria-hidden="true" className="relative h-56 w-16 shrink-0 text-right text-xs text-muted">
          {ticks.map((t) => (
            <span key={t.value} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(t.value / max) * 100}%` }}>
              {t.formatted}
            </span>
          ))}
        </div>
        <div className="relative h-56 flex-1">
          {ticks.map((t) => (
            <span key={t.value} aria-hidden="true" className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t.value / max) * 100}%` }} />
          ))}
          <ul className="relative flex h-full items-end gap-2">
            {data.map((d, i) => (
              <li key={d.label} className="relative flex h-full flex-1 items-end justify-center">
                <button type="button" className="group flex h-full w-full items-end justify-center" aria-label={`${d.label}: ${d.formatted}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                  <span className="block w-full max-w-12 rounded-t-[4px] bg-royal-500 transition-opacity" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0, opacity: active === null || active === i ? 1 : 0.45 }} />
                </button>
                {active === i && (
                  <span role="tooltip" className="pointer-events-none absolute z-10 whitespace-nowrap bg-navy-900 px-2 py-1 text-xs text-white" style={{ bottom: `calc(${(d.value / max) * 100}% + 6px)` }}>
                    {d.label} · {d.formatted}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div aria-hidden="true" className="ml-[4.75rem] mt-2 flex gap-2 text-center text-xs text-muted">
        {data.map((d) => (
          <span key={d.label} className="flex-1">
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
