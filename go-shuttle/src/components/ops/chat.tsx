'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { formatDateTime } from '@/shared/time';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useErrorMessage } from '../ui/use-error';

type Message = { id: string; body: string; fromStaff: boolean; createdAt: string };

/** Driver ↔ dispatch chat, used on both sides. Polls every few seconds while open. */
export function Chat({ url, mine }: { url: string; mine: 'staff' | 'driver' }) {
  const t = useTranslations('driver.chat');
  const c = useTranslations('common.actions');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const message = useErrorMessage();
  const [items, setItems] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api<{ messages: Message[] }>(url).then((r) => setItems(r.messages), (e) => setError(message(e)));
  }, [url, message]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [items.length]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await api(url, { body: { body: text } });
      setText('');
      setError('');
      load();
    } catch (err) {
      setError(message(err));
    }
  };

  return (
    <div className="flex h-full min-h-80 flex-col">
      <ul className="flex-1 space-y-2 overflow-y-auto pb-3" aria-live="polite" data-lenis-prevent>
        {items.length === 0 && <li className="text-sm text-muted">{t('empty')}</li>}
        {items.map((m) => {
          const own = m.fromStaff === (mine === 'staff');
          return (
            <li key={m.id} className={`max-w-[85%] p-3 text-sm ${own ? 'ml-auto bg-navy-900 text-white' : 'bg-mist'}`}>
              <p className="whitespace-pre-line">{m.body}</p>
              <p className={`mt-1 text-xs ${own ? 'text-white/60' : 'text-muted'}`}>{formatDateTime(m.createdAt, locale)}</p>
            </li>
          );
        })}
        <div ref={end} />
      </ul>
      <Feedback error={error} />
      <form onSubmit={send} className="flex gap-2 border-t border-line pt-3">
        <input className="input" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={t('placeholder')} aria-label={t('placeholder')} />
        <button className="btn btn-primary">{c('send')}</button>
      </form>
    </div>
  );
}
