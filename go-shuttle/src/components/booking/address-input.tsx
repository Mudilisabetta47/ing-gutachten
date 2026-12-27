'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { useLocale } from 'next-intl';
import type { GeoPoint } from '@/server/db/schema';
import { api } from '../api';
import { Icon, type IconName } from '../ui/icon';

type Suggestion = { id: string; label: string; detail: string; point?: GeoPoint };

/** Accessible address combobox backed by the configured maps provider. */
export function AddressInput({
  label,
  value,
  onChange,
  icon = 'pin',
  error,
  required,
  placeholder,
}: {
  label: string;
  value: GeoPoint | null;
  onChange: (point: GeoPoint | null, text: string) => void;
  icon?: IconName;
  error?: string;
  required?: boolean;
  placeholder?: string;
}) {
  const locale = useLocale();
  const id = useId();
  const [text, setText] = useState(value?.address ?? '');
  const [lastValue, setLastValue] = useState(value);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const session = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef(0);

  // Adopt externally provided values (prefill) without fighting the user's typing.
  if (value !== lastValue) {
    setLastValue(value);
    if (value) setText(value.address);
  }

  const search = (query: string) => {
    clearTimeout(timer.current);
    if (query.trim().length < 2) {
      setItems([]);
      return;
    }
    timer.current = setTimeout(async () => {
      session.current ||= crypto.randomUUID();
      const ticket = ++request.current;
      try {
        const data = await api<{ suggestions: Suggestion[] }>(`/api/maps/autocomplete?q=${encodeURIComponent(query)}&locale=${locale}&session=${session.current}`);
        if (ticket !== request.current) return;
        setItems(data.suggestions);
        setActive(0);
        setOpen(true);
      } catch {
        setItems([]);
      }
    }, 220);
  };

  const choose = async (item: Suggestion) => {
    setOpen(false);
    let point = item.point ?? null;
    if (!point) {
      try {
        point = (await api<{ point: GeoPoint }>(`/api/maps/place?id=${encodeURIComponent(item.id)}&locale=${locale}&session=${session.current}`)).point;
      } catch {
        point = null;
      }
    }
    session.current = '';
    const shown = point?.address ?? `${item.label}, ${item.detail}`;
    setText(shown);
    setLastValue(point);
    onChange(point, shown);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void choose(items[active]!);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <Icon name={icon} size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-royal-500" />
        <input
          id={id}
          className="input pl-10"
          value={text}
          placeholder={placeholder}
          required={required}
          autoComplete="off"
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && items[active] ? `${id}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setText(e.target.value);
            setLastValue(null);
            onChange(null, e.target.value);
            search(e.target.value);
          }}
          onFocus={() => items.length && !value && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKey}
        />
      </div>
      {error && <p className="field-error">{error}</p>}
      {open && items.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute left-0 right-0 z-30 mt-1.5 max-h-72 overflow-auto rounded-md border border-line bg-white p-1 text-navy-900 shadow-[0_24px_60px_-20px_rgb(16_27_48/0.35)]" data-lenis-prevent>
          {items.map((item, i) => (
            <li
              key={item.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer rounded-sm px-3 py-2.5 ${i === active ? 'bg-royal-50' : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void choose(item)}
            >
              <span className="block text-sm font-bold">{item.label}</span>
              <span className="block text-xs text-muted">{item.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
