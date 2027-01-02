'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import type { ConsoleAlert, ConsoleData, ConsoleOrder } from '@/server/dispatch/console';
import { formatTime } from '@/shared/time';
import { api } from '../api';
import { RouteMap, type MapPoint } from '../map/route-map';
import { Icon } from '../ui/icon';
import { useErrorMessage } from '../ui/use-error';
import { Chat } from './chat';
import { Drawer } from './drawer';

type Filter = 'all' | 'unassigned' | 'running' | 'delayed';
type Suggestion = { driverId: string; vehicleId: string; driver: string; vehicle: string; deadheadKm: number; warnings: { code: string }[] };

const LIVE = ['en_route', 'arrived', 'passenger_on_board', 'in_progress', 'destination_reached'];
/** One colour per phase, readable on the dark ground. */
const TONE: Record<string, string> = {
  unassigned: '#fbbf24',
  assigned: '#8ea6f9',
  accepted: '#6b8cff',
  en_route: '#22d3ee',
  arrived: '#22d3ee',
  passenger_on_board: '#34d399',
  in_progress: '#34d399',
  destination_reached: '#a7f3d0',
  completed: '#64748b',
};
const HOUR = 3_600_000;

const panel = 'flex min-h-0 flex-col bg-navy-950';
const head = 'flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-white/55';

function useMinutes() {
  const t = useTranslations('ops.console');
  return (minutes: number) => (Math.abs(minutes) >= 90 ? t('hours', { hours: Math.floor(Math.abs(minutes) / 60), minutes: Math.abs(minutes) % 60 }) : t('minutes', { minutes: Math.abs(minutes) }));
}

/** Clock, connection and counters. */
function Status({ data, live, filter, onFilter, onBroadcast }: { data: ConsoleData; live: boolean; filter: Filter; onFilter: (f: Filter) => void; onBroadcast: () => void }) {
  const t = useTranslations('ops.console');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const [clock, setClock] = useState(data.now);
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date().toISOString()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = new Date(clock).getUTCSeconds().toString().padStart(2, '0');
  const counters: [Filter | null, string, number][] = [
    ['all', t('today'), data.counters.today],
    ['unassigned', t('unassigned'), data.counters.unassigned],
    ['running', t('running'), data.counters.running],
    ['delayed', t('delayed'), data.counters.delayed],
    [null, t('requests'), data.counters.requests],
  ];
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-white/10 px-4 py-3">
      <h1 className="text-xl font-medium tracking-tight">{t('title')}</h1>
      <p className="font-mono text-2xl tabular-nums" suppressHydrationWarning>
        {formatTime(clock, locale)}
        <span className="text-white/40">:{seconds}</span>
      </p>
      <p className="flex items-center gap-2 text-sm" role="status">
        <span aria-hidden="true" className={`size-2 rounded-full ${live ? 'bg-[#34d399]' : 'bg-[#fbbf24]'}`} />
        {live ? t('live') : t('offline')}
      </p>
      <ul className="flex flex-wrap gap-1">
        {counters.map(([key, label, value]) => {
          const warn = value > 0 && (key === 'unassigned' || key === 'delayed' || key === null);
          const content = (
            <>
              <span className={`block text-2xl font-medium leading-none tabular-nums ${warn ? 'text-[#fbbf24]' : ''}`}>{value}</span>
              <span className="mt-1 block text-[0.7rem] uppercase tracking-[0.12em] text-white/55">{label}</span>
            </>
          );
          return (
            <li key={label}>
              {key ? (
                <button type="button" aria-pressed={filter === key} onClick={() => onFilter(key)} className={`min-w-[4.25rem] border px-2.5 py-1.5 text-left ${filter === key ? 'border-white/60 bg-white/10' : 'border-white/10 hover:border-white/30'}`}>
                  {content}
                </button>
              ) : (
                <Link href="/ops/bookings" className="block min-w-[4.25rem] border border-white/10 px-2.5 py-1.5 hover:border-white/30">
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <div className="ml-auto flex flex-wrap gap-2">
        <button type="button" className="btn btn-sm btn-ghost-light !px-3" onClick={onBroadcast}>
          {t('broadcast')}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-ghost-light hidden !px-3 2xl:inline-flex"
          onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}))}
        >
          {t('fullscreen')}
        </button>
        <Link href="/ops/bookings/new" className="btn btn-sm btn-light">
          + {t('newOrder')}
        </Link>
      </div>
    </header>
  );
}

function OrderStream({ orders, selected, fresh, onSelect }: { orders: ConsoleOrder[]; selected: string | null; fresh: Set<string>; onSelect: (id: string) => void }) {
  const t = useTranslations('ops.console');
  const c = useTranslations('common.rideStatus');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  return (
    <ul className="min-h-0 flex-1 divide-y divide-white/10 overflow-y-auto" data-lenis-prevent>
      {orders.length === 0 && <li className="px-4 py-6 text-sm text-white/55">{t('noOrders')}</li>}
      {orders.map((o) => (
        <li key={o.id} className={fresh.has(o.id) ? 'console-fresh' : ''}>
          <button type="button" aria-pressed={selected === o.id} onClick={() => onSelect(o.id)} className={`grid w-full grid-cols-[3.75rem_1fr] gap-3 border-l-2 px-3 py-2.5 text-left ${selected === o.id ? 'bg-white/10' : 'hover:bg-white/5'}`} style={{ borderLeftColor: TONE[o.status] }}>
            <span className="tabular-nums">
              <span className="block text-lg font-medium leading-tight">{formatTime(o.pickupAt, locale)}</span>
              <span className="block text-[0.7rem] text-white/45">{new Date(o.pickupAt).toLocaleDateString(locale, { weekday: 'short', timeZone: 'Europe/Berlin' })}</span>
            </span>
            <span className="min-w-0">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{o.passenger}</span>
                <span className="shrink-0 text-[0.7rem] uppercase tracking-wide" style={{ color: TONE[o.status] }}>
                  {c(o.status as 'assigned')}
                </span>
              </span>
              <span className="block truncate text-sm text-white/65">
                {o.from} → {o.to}
              </span>
              <span className="flex flex-wrap gap-x-2 text-[0.75rem] text-white/45">
                <span>{o.reference}</span>
                <span>{o.vehicleClass}</span>
                {o.driver && <span>{o.driver}</span>}
                {o.flightNumber && <span>✈ {o.flightNumber}</span>}
                {o.delayMinutes >= 10 && <span className="text-[#f87171]">+{o.delayMinutes} min</span>}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Details of the selected order with quick assignment and contact. */
function OrderCard({ order, onChat, onChanged, onClose }: { order: ConsoleOrder; onChat: (driver: { id: string; name: string }) => void; onChanged: () => void; onClose: () => void }) {
  const t = useTranslations('ops.console');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const message = useErrorMessage();
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const assignable = ['unassigned', 'assigned', 'accepted'].includes(order.status);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={order.reference} className="max-h-[42svh] shrink-0 overflow-y-auto border-t border-white/10 bg-navy-900 p-4" data-lenis-prevent>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-medium">
            {formatTime(order.pickupAt, locale)} · {order.passenger}
            {order.company && <span className="text-white/55"> · {order.company}</span>}
          </p>
          <p className="text-sm text-white/65">
            {order.from} → {order.to}
          </p>
          <p className="mt-1 text-sm text-white/55">
            {order.reference} · {order.vehicleClass} · {t('party', { p: order.passengers, l: order.luggage })}
            {order.flightNumber && ` · ✈ ${order.flightNumber}`}
            {order.etaAt && ` · ETA ${formatTime(order.etaAt, locale)}`}
          </p>
          <p className="text-sm text-white/55">
            {t('driver')}: {order.driver ?? '—'} · {t('vehicle')}: {order.vehicle ?? '—'}
          </p>
        </div>
        <button type="button" className="grid size-9 place-items-center text-white/60 hover:text-white" aria-label={t('closeOrder')} onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={{ pathname: '/ops/bookings/[id]', params: { id: order.bookingId } }} className="btn btn-sm btn-light">
          {t('openBooking')}
        </Link>
        <a href={`tel:${order.phone.replace(/[^+0-9]/g, '')}`} className="btn btn-sm btn-ghost-light">
          <Icon name="phone" size={16} /> {t('call')}
        </a>
        {order.driverId && (
          <button type="button" className="btn btn-sm btn-ghost-light" onClick={() => onChat({ id: order.driverId!, name: order.driver! })}>
            {t('message')}
          </button>
        )}
        {assignable && (
          <button type="button" className="btn btn-sm btn-ghost-light" disabled={busy} onClick={() => void run(async () => setSuggestions((await api<{ suggestions: Suggestion[] }>(`/api/ops/rides/${order.id}?view=suggestions`)).suggestions))}>
            {t('suggest')}
          </button>
        )}
        <Link href={{ pathname: '/ops/dispatch', query: { date: order.pickupAt.slice(0, 10) } }} className="btn btn-sm btn-ghost-light">
          {t('dispatch')}
        </Link>
      </div>
      {suggestions && (
        <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
          {suggestions.length === 0 && <li className="py-2 text-sm text-white/55">{t('noSuggestion')}</li>}
          {suggestions.map((s) => (
            <li key={`${s.driverId}${s.vehicleId}`} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-medium">{s.driver}</span> · {s.vehicle}
                <span className="text-white/45"> · {t('deadhead', { km: s.deadheadKm })}</span>
                {s.warnings.length > 0 && <span className="text-[#fbbf24]"> · {t('warnings', { count: s.warnings.length })}</span>}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await api(`/api/ops/rides/${order.id}`, { body: { driverId: s.driverId, vehicleId: s.vehicleId, acknowledge: s.warnings.length > 0 } });
                    setSuggestions(null);
                    onChanged();
                  })
                }
              >
                {s.warnings.length ? t('assignAnyway') : t('assign')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-[#f87171]">
          {error}
        </p>
      )}
    </section>
  );
}

/** Who does what in the next twelve hours. */
function Timeline({ data, selected, onSelect }: { data: ConsoleData; selected: string | null; onSelect: (id: string) => void }) {
  const t = useTranslations('ops.console');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const now = new Date(data.now).getTime();
  const start = Math.floor((now - HOUR) / HOUR) * HOUR;
  const span = 12 * HOUR;
  const position = (iso: string) => ((new Date(iso).getTime() - start) / span) * 100;
  const inWindow = data.orders.filter((o) => new Date(o.endsAt).getTime() > start && new Date(o.pickupAt).getTime() < start + span);
  const rows = [
    ...(inWindow.some((o) => !o.driverId) ? [{ id: null, name: t('unassignedRow') }] : []),
    ...data.drivers.filter((d) => d.state !== 'off' || inWindow.some((o) => o.driverId === d.id)).map((d) => ({ id: d.id, name: d.name })),
  ];
  const marker = ((now - start) / span) * 100;
  return (
    <div className="overflow-x-auto" data-lenis-prevent>
      <div className="min-w-[640px] px-4 py-2">
        <div className="grid grid-cols-[9rem_1fr] text-[0.7rem] text-white/45">
          <span />
          <div className="relative h-4">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${(i / 12) * 100}%` }}>
                {i > 0 && formatTime(new Date(start + i * HOUR).toISOString(), locale)}
              </span>
            ))}
          </div>
        </div>
        {rows.length === 0 && <p className="py-3 text-sm text-white/55">{t('noOrders')}</p>}
        {rows.map((row) => (
          <div key={row.id ?? 'none'} className="grid grid-cols-[9rem_1fr] items-center border-t border-white/10">
            <span className={`truncate pr-2 text-sm ${row.id ? '' : 'text-[#fbbf24]'}`}>{row.name}</span>
            <div className="relative h-8">
              <span aria-hidden="true" className="absolute inset-y-0 w-px bg-[#f87171]" style={{ left: `${marker}%` }} />
              {inWindow
                .filter((o) => (o.driverId ?? null) === row.id)
                .map((o) => {
                  const left = Math.max(0, position(o.pickupAt));
                  const width = Math.max(1.2, Math.min(100, position(o.endsAt)) - left);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onSelect(o.id)}
                      title={`${formatTime(o.pickupAt, locale)} ${o.passenger} · ${o.reference}`}
                      aria-label={`${formatTime(o.pickupAt, locale)} ${o.passenger}, ${o.reference}`}
                      className={`absolute inset-y-1.5 overflow-hidden truncate px-1 text-left text-[0.7rem] text-navy-950 ${selected === o.id ? 'outline outline-2 outline-white' : ''}`}
                      style={{ left: `${left}%`, width: `${width}%`, background: TONE[o.status] }}
                    >
                      {o.passenger}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Alerts({ alerts, onSelect }: { alerts: ConsoleAlert[]; onSelect: (id: string) => void }) {
  const t = useTranslations('ops.console');
  const duration = useMinutes();
  const text = (a: ConsoleAlert) => {
    if (a.kind === 'unassigned') return t((a.minutes ?? 0) < 0 ? 'alert.unassignedPast' : 'alert.unassigned', { reference: a.reference ?? '', time: duration(a.minutes ?? 0) });
    return t(`alert.${a.kind}` as 'alert.delayed', { reference: a.reference ?? '', name: a.name ?? '', count: a.count ?? 0, time: duration(a.minutes ?? 0) });
  };
  const colour = { critical: '#f87171', warn: '#fbbf24', info: '#8ea6f9' };
  const row = (a: ConsoleAlert, children: ReactNode) => {
    const cls = 'block w-full border-l-2 px-3 py-2 text-left text-sm hover:bg-white/5';
    const style = { borderLeftColor: colour[a.severity] };
    if (a.rideId)
      return (
        <button type="button" className={cls} style={style} onClick={() => onSelect(a.rideId!)}>
          {children}
        </button>
      );
    if (a.bookingId)
      return (
        <Link href={{ pathname: '/ops/bookings/[id]', params: { id: a.bookingId } }} className={cls} style={style}>
          {children}
        </Link>
      );
    const href = a.kind === 'damage' ? '/ops/fleet' : a.kind === 'ticket' ? '/ops/support' : a.kind === 'charges' ? '/ops/bookings' : '/ops/drivers';
    return (
      <Link href={href} className={cls} style={style}>
        {children}
      </Link>
    );
  };
  return (
    <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2" data-lenis-prevent aria-live="polite">
      {alerts.length === 0 && <li className="px-3 py-2 text-sm text-white/55">{t('noAlerts')}</li>}
      {alerts.map((a) => (
        <li key={a.id}>{row(a, text(a))}</li>
      ))}
    </ul>
  );
}

function Crew({ data, onChat }: { data: ConsoleData; onChat: (driver: { id: string; name: string }) => void }) {
  const t = useTranslations('ops.console');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const dot = { driving: '#6b8cff', available: '#34d399', off: '#475569' };
  return (
    <>
      <ul className="divide-y divide-white/10">
        {data.drivers.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: dot[d.state] }} />
              <span className="min-w-0">
                <span className="block truncate text-sm">{d.name}</span>
                <span className="block text-[0.72rem] text-white/45">
                  {t(`state.${d.state}`)}
                  {d.shiftEndsAt && d.state !== 'off' ? ` · ${t('shiftUntil', { time: formatTime(d.shiftEndsAt, locale) })}` : ''}
                </span>
              </span>
            </span>
            <button type="button" className="btn btn-sm btn-ghost-light !min-h-8 !px-2.5" onClick={() => onChat({ id: d.id, name: d.name })}>
              {t('message')}
              {d.unread > 0 && <span className="rounded-sm bg-royal-500 px-1.5 text-xs text-white">{d.unread}</span>}
            </button>
          </li>
        ))}
      </ul>
      <h2 className={head}>{t('vehicles')}</h2>
      <ul className="grid grid-cols-2 gap-px bg-white/10 xl:grid-cols-1">
        {data.vehicles.map((v) => (
          <li key={v.id} className="flex items-center justify-between gap-2 bg-navy-950 px-4 py-2 text-sm">
            <span className="truncate">
              {v.plate} · <span className="text-white/55">{v.model}</span>
            </span>
            <span className={`shrink-0 text-[0.72rem] ${v.inUse ? 'text-[#6b8cff]' : v.status === 'maintenance' ? 'text-[#fbbf24]' : 'text-[#34d399]'}`}>{v.inUse ? t('inUse') : v.status === 'maintenance' ? t('workshop') : t('free')}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Broadcast({ onDone }: { onDone: () => void }) {
  const t = useTranslations('ops.console');
  const message = useErrorMessage();
  const [text, setText] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { recipients } = await api<{ recipients: number }>('/api/ops/broadcast', { body: { body: text } });
      setResult(t('broadcastSent', { count: recipients }));
      setText('');
      onDone();
    } catch (err) {
      setError(message(err));
    }
  };
  return (
    <form onSubmit={send} className="space-y-3">
      <label className="block">
        <span className="label">{t('broadcastHint')}</span>
        <textarea className="input" required minLength={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button className="btn btn-primary">{t('broadcastSend')}</button>
      {result && (
        <p role="status" className="text-sm text-ok">
          {result}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </form>
  );
}

export function Console({ initial, mapStyleUrl }: { initial: ConsoleData; mapStyleUrl: string | null }) {
  const t = useTranslations('ops.console');
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [chat, setChat] = useState<{ id: string; name: string } | null>(null);
  const [broadcast, setBroadcast] = useState(false);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef(new Set(initial.orders.map((o) => o.id)));
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = useCallback(() => {
    clearTimeout(debounce.current);
    debounce.current = setTimeout(
      () =>
        api<ConsoleData>('/api/ops/console').then(
          (next) => {
            // Highlight orders that arrived since the last look.
            const added = next.orders.filter((o) => !known.current.has(o.id)).map((o) => o.id);
            for (const id of added) known.current.add(id);
            if (added.length) {
              setFresh(new Set(added));
              setTimeout(() => setFresh(new Set()), 8000);
            }
            setData(next);
          },
          () => setConnected(false),
        ),
      250,
    );
  }, []);

  useEffect(() => {
    const source = new EventSource('/api/ops/events');
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = reload;
    const poll = setInterval(reload, 20_000);
    return () => {
      source.close();
      clearInterval(poll);
      clearTimeout(debounce.current);
    };
  }, [reload]);

  const orders = useMemo(() => {
    const active = data.orders.filter((o) => o.status !== 'completed' || new Date(o.pickupAt).getTime() > new Date(data.now).getTime() - 3 * HOUR);
    if (filter === 'unassigned') return active.filter((o) => o.status === 'unassigned');
    if (filter === 'running') return active.filter((o) => LIVE.includes(o.status));
    if (filter === 'delayed') return active.filter((o) => o.delayMinutes >= 10 && o.status !== 'completed');
    return active;
  }, [data, filter]);
  const order = data.orders.find((o) => o.id === selected) ?? null;

  const points: MapPoint[] = useMemo(() => {
    const vehicles: MapPoint[] = data.orders.flatMap((o) => (o.position ? [{ lat: o.position.lat, lng: o.position.lng, kind: 'vehicle' as const, label: o.driver?.split(' ')[0] ?? o.reference }] : []));
    if (order) {
      return [
        { lat: order.fromPoint.lat, lng: order.fromPoint.lng, kind: 'pickup' },
        ...(order.toPoint ? [{ lat: order.toPoint.lat, lng: order.toPoint.lng, kind: 'dropoff' as const }] : []),
        ...vehicles,
      ];
    }
    const waiting: MapPoint[] = data.orders.filter((o) => o.status === 'unassigned').map((o) => ({ lat: o.fromPoint.lat, lng: o.fromPoint.lng, kind: 'alert' }));
    return [{ lat: data.base.lat, lng: data.base.lng, kind: 'base', label: data.base.label }, ...waiting, ...vehicles];
  }, [data, order]);

  const select = (id: string) => setSelected((current) => (current === id ? null : id));

  return (
    <div className="on-dark -m-4 flex min-h-[calc(100dvh-4rem)] flex-col bg-navy-950 text-white md:-m-8 lg:h-dvh lg:min-h-0">
      <Status data={data} live={connected} filter={filter} onFilter={setFilter} onBroadcast={() => setBroadcast(true)} />
      <div className="grid min-h-0 flex-1 gap-px bg-white/10 xl:grid-cols-[22rem_minmax(0,1fr)_19rem]">
        <section className={`${panel} max-h-[60svh] xl:max-h-none`}>
          <h2 className={head}>
            {t('orders')} <span className="tabular-nums">{orders.length}</span>
          </h2>
          <OrderStream orders={orders} selected={selected} fresh={fresh} onSelect={select} />
        </section>

        <section className={`${panel} order-first xl:order-none`} aria-label={t('map')}>
          <div className="relative min-h-[320px] flex-1">
            <RouteMap points={points} geometry={order?.geometry} styleUrl={mapStyleUrl} tone="dark" minSpan={order ? 0.4 : 1.1} label={t('map')} className="absolute inset-0 h-full w-full !rounded-none" />
            <p className="pointer-events-none absolute bottom-1 left-3 text-[0.7rem] text-white/40">{t('positionNote')}</p>
          </div>
          {order ? <OrderCard key={order.id} order={order} onChat={setChat} onChanged={reload} onClose={() => setSelected(null)} /> : null}
          <div className="border-t border-white/10">
            <h2 className={head}>{t('timeline')}</h2>
            <div className="max-h-56 overflow-y-auto" data-lenis-prevent>
              <Timeline data={data} selected={selected} onSelect={select} />
            </div>
          </div>
        </section>

        <aside className={`${panel} overflow-y-auto`} data-lenis-prevent>
          <h2 className={head}>
            {t('alerts')} <span className="tabular-nums">{data.alerts.length}</span>
          </h2>
          <div className="max-h-80 shrink-0 overflow-y-auto" data-lenis-prevent>
            <Alerts alerts={data.alerts} onSelect={(id) => setSelected(id)} />
          </div>
          <h2 className={`${head} border-t`}>{t('crew')}</h2>
          <Crew data={data} onChat={setChat} />
        </aside>
      </div>

      <Drawer open={chat !== null} title={chat ? t('chatWith', { name: chat.name }) : ''} onClose={() => { setChat(null); reload(); }}>
        {chat && (
          <div className="text-navy-900">
            <Chat url={`/api/ops/drivers/${chat.id}/messages`} mine="staff" />
          </div>
        )}
      </Drawer>
      <Drawer open={broadcast} title={t('broadcast')} onClose={() => setBroadcast(false)}>
        <div className="text-navy-900">
          <Broadcast onDone={reload} />
        </div>
      </Drawer>
    </div>
  );
}
