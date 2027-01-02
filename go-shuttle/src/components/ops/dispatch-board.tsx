'use client';

import { DndContext, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import type { Finding } from '@/server/compliance';
import { formatDateTime, formatTime } from '@/shared/time';
import { api, ApiClientError } from '../api';
import { Feedback } from '../app/feedback';
import { PageTitle } from '../app/ui';
import { statusTone } from '@/shared/status-tone';
import { useErrorMessage } from '../ui/use-error';
import { RouteMap } from '../map/route-map';
import { Drawer } from './drawer';

export type BoardRide = {
  id: string;
  bookingId: string;
  reference: string;
  unit: number;
  day: string;
  startMinute: number;
  durationMinutes: number;
  pickupAt: string;
  status: string;
  driverId: string | null;
  vehicleId: string | null;
  from: string;
  to: string;
  passengers: number;
  classCode: string;
  delayMinutes: number;
};

export type BoardDriver = { id: string; name: string; shifts: { day: string; startMinute: number; endMinute: number; vehicleId: string | null }[]; bookedMinutes: number; shiftMinutes: number };
export type BoardVehicle = { id: string; label: string };

type Props = {
  view: 'day' | 'week' | 'month';
  date: string;
  days: string[];
  previous: string;
  next: string;
  today: string;
  rides: BoardRide[];
  drivers: BoardDriver[];
  vehicles: BoardVehicle[];
};

const LANE = 56;
const HOUR = 64;
const time = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const assignable = (status: string) => ['unassigned', 'assigned', 'accepted'].includes(status);

/** Stacks overlapping rides into separate lanes so none is hidden. */
function lanes(rides: BoardRide[]) {
  const ends: number[] = [];
  const placed = [...rides]
    .sort((a, b) => a.startMinute - b.startMinute)
    .map((ride) => {
      let lane = ends.findIndex((end) => end <= ride.startMinute);
      if (lane === -1) lane = ends.length;
      ends[lane] = ride.startMinute + Math.max(ride.durationMinutes, 90);
      return { ride, lane };
    });
  return { placed, count: Math.max(1, ends.length) };
}

function Chip({ ride, onOpen, style, compact }: { ride: BoardRide; onOpen: (r: BoardRide) => void; style?: React.CSSProperties; compact?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: ride.id, disabled: !assignable(ride.status) });
  const tone = !ride.driverId || !ride.vehicleId ? 'border-warn bg-warn/10' : ride.status === 'completed' ? 'border-line bg-mist' : ride.delayMinutes >= 10 ? 'border-bad bg-bad/10' : 'border-royal-500 bg-royal-50';
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={() => onOpen(ride)}
      style={{ ...style, transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, zIndex: isDragging ? 40 : undefined }}
      className={`touch-none overflow-hidden rounded-sm border-l-2 px-2 py-1 text-left text-xs leading-tight ${tone} ${compact ? 'w-full' : 'absolute'} ${isDragging ? 'opacity-80 shadow-lg' : ''} ${assignable(ride.status) ? 'cursor-grab' : 'cursor-pointer'}`}
    >
      <span className="block truncate font-medium">
        {time(ride.startMinute)} {ride.reference}
      </span>
      <span className="block truncate text-muted">{ride.from.split(',')[0]} → {ride.to.split(',')[0]}</span>
    </button>
  );
}

function Drop({ id, children, className, style }: { id: string; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`${className ?? ''} ${isOver ? 'bg-royal-100/70' : ''}`} style={style}>
      {children}
    </div>
  );
}

export function DispatchBoard(props: Props) {
  const t = useTranslations('ops.dispatch');
  const a = useTranslations('app');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const router = useRouter();
  const [selected, setSelected] = useState<{ ride: BoardRide; driverId: string | null; vehicleId: string | null } | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }));
  const { view, date, days, rides, drivers } = props;

  // Refresh when another dispatcher or a driver changes something.
  useEffect(() => {
    const source = new EventSource('/api/ops/events');
    let timer: ReturnType<typeof setTimeout>;
    source.onmessage = (e) => {
      if (JSON.parse(e.data).type !== 'ride') return;
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 400);
    };
    return () => {
      clearTimeout(timer);
      source.close();
    };
  }, [router]);

  const go = (nextView: string, nextDate: string) => router.push({ pathname: '/ops/dispatch', query: { view: nextView, date: nextDate } });

  const open = useCallback(
    (ride: BoardRide, driverId = ride.driverId) => {
      const shift = drivers.find((d) => d.id === driverId)?.shifts.find((s) => s.day === ride.day);
      setSelected({ ride, driverId, vehicleId: ride.vehicleId ?? shift?.vehicleId ?? null });
    },
    [drivers],
  );

  const onDragEnd = (event: DragEndEvent) => {
    const ride = rides.find((r) => r.id === event.active.id);
    if (!ride || !event.over) return;
    const [driverId, day] = String(event.over.id).split('|');
    if (day !== ride.day) return;
    const target = driverId === 'none' ? null : driverId!;
    if (target === ride.driverId) return;
    open(ride, target);
  };

  const dayLabel = (d: string) => new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(`${d}T12:00:00Z`));
  const rows = [{ id: 'none', name: t('unassigned') }, ...drivers];
  const driverOf = (r: BoardRide) => r.driverId ?? 'none';

  return (
    <>
      <PageTitle title={view === 'month' ? new Intl.DateTimeFormat(locale === 'de' ? 'de-DE' : 'en-GB', { month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`)) : view === 'day' ? dayLabel(date) : `${dayLabel(days[0]!)} – ${dayLabel(days[days.length - 1]!)}`}>
        <div className="flex border border-navy-900 bg-white" role="group">
          {(['day', 'week', 'month'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => go(v, date)} className={`min-h-9 px-4 text-sm font-medium ${view === v ? 'bg-navy-900 text-white' : ''}`}>
              {t(v)}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => go(view, props.previous)}>
          {t('previous')}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => go(view, props.today)}>
          {a('today')}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => go(view, props.next)}>
          {t('next')}
        </button>
        <Link href="/ops/bookings/new" className="btn btn-primary btn-sm">
          +
          <span className="sr-only">new</span>
        </Link>
      </PageTitle>

      <p className="mb-3 text-sm text-muted">{view === 'month' ? '' : t('dragHint')}</p>

      <DndContext sensors={sensors} onDragEnd={onDragEnd} id="dispatch">
        {view === 'day' && (
          <div className="panel overflow-x-auto" data-lenis-prevent>
            <div style={{ width: 176 + 24 * HOUR }}>
              <div className="flex border-b border-navy-900 text-xs text-muted">
                <div className="sticky left-0 z-30 w-44 shrink-0 bg-white p-2">{t('driver')}</div>
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="border-l border-line p-2" style={{ width: HOUR }}>
                    {String(h).padStart(2, '0')}
                  </div>
                ))}
              </div>
              {rows.map((row) => {
                const own = rides.filter((r) => driverOf(r) === row.id && r.day === date);
                const driver = drivers.find((d) => d.id === row.id);
                const { placed, count } = lanes(own);
                return (
                  <div key={row.id} className="flex border-b border-line">
                    <div className="sticky left-0 z-30 w-44 shrink-0 border-r border-line bg-white p-2 text-sm">
                      <span className={`block truncate font-medium ${row.id === 'none' ? 'text-warn' : ''}`}>{row.name}</span>
                      <span className="text-xs text-muted">
                        {t('rides', { count: own.length })}
                        {driver && driver.shiftMinutes > 0 && ` · ${Math.round((driver.bookedMinutes / driver.shiftMinutes) * 100)} %`}
                      </span>
                    </div>
                    <Drop id={`${row.id}|${date}`} className="relative" style={{ width: 24 * HOUR, height: count * LANE + 8 }}>
                      {driver?.shifts.filter((s) => s.day === date).map((s, i) => (
                        <span key={i} aria-hidden="true" title={t('shift')} className="absolute inset-y-0 bg-mist" style={{ left: (s.startMinute / 60) * HOUR, width: ((s.endMinute - s.startMinute) / 60) * HOUR }} />
                      ))}
                      {Array.from({ length: 24 }, (_, h) => (
                        <span key={h} aria-hidden="true" className="absolute inset-y-0 border-l border-line/60" style={{ left: h * HOUR }} />
                      ))}
                      {placed.map(({ ride, lane }) => (
                        <Chip key={ride.id} ride={ride} onOpen={open} style={{ left: (ride.startMinute / 60) * HOUR, width: Math.max(96, (ride.durationMinutes / 60) * HOUR), top: 4 + lane * LANE, height: LANE - 6 }} />
                      ))}
                    </Drop>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'week' && (
          <div className="panel overflow-x-auto" data-lenis-prevent>
            <table className="w-full min-w-[960px] table-fixed border-collapse text-sm">
              <thead>
                <tr className="border-b border-navy-900 text-left text-xs text-muted">
                  <th className="w-44 p-2">{t('driver')}</th>
                  {days.map((d) => (
                    <th key={d} className="p-2">
                      <button type="button" className="underline-offset-4 hover:underline" onClick={() => go('day', d)}>
                        {dayLabel(d)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-line align-top">
                    <th className={`p-2 text-left font-medium ${row.id === 'none' ? 'text-warn' : ''}`}>{row.name}</th>
                    {days.map((d) => (
                      <td key={d} className="border-l border-line p-0">
                        <Drop id={`${row.id}|${d}`} className="min-h-16 space-y-1 p-1">
                          {rides.filter((r) => driverOf(r) === row.id && r.day === d).map((r) => (
                            <Chip key={r.id} ride={r} onOpen={open} compact />
                          ))}
                        </Drop>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DndContext>

      {view === 'month' && (
        <div className="panel overflow-x-auto">
          <div className="grid min-w-[640px] grid-cols-7">
            {days.map((d) => {
              const own = rides.filter((r) => r.day === d);
              const open_ = own.filter((r) => !r.driverId || !r.vehicleId).length;
              const inMonth = d.slice(0, 7) === date.slice(0, 7);
              return (
                <button key={d} type="button" onClick={() => go('day', d)} className={`min-h-24 border-b border-r border-line p-2 text-left align-top hover:bg-mist ${inMonth ? '' : 'text-muted/60'}`}>
                  <span className="text-sm font-medium">{dayLabel(d)}</span>
                  {own.length > 0 && <span className="mt-2 block text-sm">{t('rides', { count: own.length })}</span>}
                  {open_ > 0 && <span className="badge badge-amber mt-1">{open_} · {t('unassigned')}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view !== 'month' && rides.length === 0 && <p className="mt-4 text-sm text-muted">{t('noRides')}</p>}

      <Drawer open={selected !== null} title={selected?.ride.reference ?? ''} onClose={() => setSelected(null)}>
        {selected && (
          <AssignPanel
            key={`${selected.ride.id}:${selected.driverId}`}
            {...selected}
            drivers={drivers}
            vehicles={props.vehicles}
            onDone={() => {
              setSelected(null);
              router.refresh();
            }}
          />
        )}
      </Drawer>
    </>
  );
}

type Suggestion = { driverId: string; vehicleId: string; driver: string; vehicle: string; deadheadKm: number; warnings: Finding[] };
type History = { events: { id: string; type: string; toStatus: string | null; createdAt: string; note: string | null }[]; track: { lat: number; lng: number }[] };

function AssignPanel({ ride, driverId: initialDriver, vehicleId: initialVehicle, drivers, vehicles, onDone }: { ride: BoardRide; driverId: string | null; vehicleId: string | null; drivers: BoardDriver[]; vehicles: BoardVehicle[]; onDone: () => void }) {
  const t = useTranslations('ops.dispatch');
  const c = useTranslations('common');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const message = useErrorMessage();
  const [driverId, setDriverId] = useState(initialDriver ?? '');
  const [vehicleId, setVehicleId] = useState(initialVehicle ?? '');
  const [findings, setFindings] = useState<Finding[] | null>(null);
  const [acknowledge, setAcknowledge] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [history, setHistory] = useState<History['events']>([]);
  const [track, setTrack] = useState<History['track']>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = !assignable(ride.status);

  useEffect(() => {
    let stale = false;
    setFindings(null);
    setAcknowledge(false);
    if (locked || (!driverId && !vehicleId)) return;
    api<{ findings: Finding[] }>(`/api/ops/rides/${ride.id}?driverId=${driverId}&vehicleId=${vehicleId}`).then(
      (r) => !stale && setFindings(r.findings),
      (e) => !stale && setError(message(e)),
    );
    return () => {
      stale = true;
    };
  }, [ride.id, driverId, vehicleId, locked, message]);

  useEffect(() => {
    api<History>(`/api/ops/rides/${ride.id}?view=history`).then((r) => {
      setHistory(r.events);
      setTrack(r.track);
    }, () => {});
  }, [ride.id]);

  const assign = async (driver: string | null, vehicle: string | null) => {
    setBusy(true);
    setError('');
    try {
      await api(`/api/ops/rides/${ride.id}`, { body: { driverId: driver, vehicleId: vehicle, acknowledge } });
      onDone();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'assignment_conflict') setFindings((err.details as { findings: Finding[] }).findings);
      setError(message(err));
    } finally {
      setBusy(false);
    }
  };

  const blocked = findings?.some((f) => f.severity === 'block');
  const label = (f: Finding) => `${t(`findings.${f.code}` as 'findings.outside_shift')}${f.detail ? ` – ${f.detail}` : ''}`;

  return (
    <div className="space-y-5">
      <div className="text-sm">
        <p className="text-lg font-medium">{formatDateTime(ride.pickupAt, locale)}</p>
        <p className="mt-1">{ride.from}</p>
        <p className="text-muted">→ {ride.to}</p>
        <p className="mt-2 flex flex-wrap gap-2">
          <span className={`badge ${statusTone(ride.status)}`}>{c(`rideStatus.${ride.status as 'assigned'}`)}</span>
          <span className="badge badge-neutral">{ride.classCode} · {ride.passengers} P</span>
          {ride.delayMinutes >= 10 && <span className="badge badge-red">+{ride.delayMinutes} min</span>}
        </p>
        <Link href={{ pathname: '/ops/bookings/[id]', params: { id: ride.bookingId } }} className="mt-2 inline-block text-royal-500 underline underline-offset-4">
          {t('openBooking')}
        </Link>
      </div>

      {!locked && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="label">{t('driver')}</span>
              <select className="input" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                <option value="">{t('choose')}</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">{t('vehicle')}</span>
              <select className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">{t('choose')}</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {findings && (
            <div aria-live="polite">
              <h3 className="label">{t('conflicts')}</h3>
              {findings.length === 0 ? (
                <p className="text-sm text-ok">{t('none')}</p>
              ) : (
                <ul className="space-y-1">
                  {findings.map((f, i) => (
                    <li key={i} className={`border-l-2 p-2 text-sm ${f.severity === 'block' ? 'border-bad bg-bad/10 text-bad' : 'border-warn bg-warn/10 text-warn'}`}>
                      {label(f)}
                    </li>
                  ))}
                </ul>
              )}
              {findings.length > 0 && !blocked && (
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-5 accent-royal-500" checked={acknowledge} onChange={(e) => setAcknowledge(e.target.checked)} />
                  {t('acknowledge')}
                </label>
              )}
            </div>
          )}

          <Feedback error={error} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={busy || (!driverId && !vehicleId) || blocked || Boolean(findings?.length && !acknowledge)} onClick={() => void assign(driverId || null, vehicleId || null)}>
              {t('assign')}
            </button>
            {ride.driverId && (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void assign(null, null)}>
                {t('unassign')}
              </button>
            )}
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void api(`/api/ops/rides/${ride.id}`, { method: 'PUT' }).then(onDone, (e) => setError(message(e)))}>
              {t('addVehicle')}
            </button>
            {ride.unit > 1 && !ride.driverId && (
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void api(`/api/ops/rides/${ride.id}`, { method: 'DELETE' }).then(onDone, (e) => setError(message(e)))}>
                {t('removeVehicle')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => api<{ suggestions: Suggestion[] }>(`/api/ops/rides/${ride.id}?view=suggestions`).then((r) => setSuggestions(r.suggestions), (e) => setError(message(e)))}
            >
              {t('getSuggestions')}
            </button>
          </div>

          {suggestions && (
            <div>
              <h3 className="label">{t('suggestions')}</h3>
              {suggestions.length === 0 && <p className="text-sm text-muted">{t('noSuggestions')}</p>}
              <ul className="divide-y divide-line border-y border-line">
                {suggestions.map((s) => (
                  <li key={`${s.driverId}${s.vehicleId}`}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:bg-mist"
                      onClick={() => {
                        setDriverId(s.driverId);
                        setVehicleId(s.vehicleId);
                      }}
                    >
                      <span>
                        <span className="font-medium">{s.driver}</span> · {s.vehicle}
                        <span className="block text-muted">{t('deadhead', { km: s.deadheadKm })}</span>
                      </span>
                      {s.warnings.length > 0 && <span className="badge badge-amber">{s.warnings.length}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-muted">{t('returnRule')}</p>
        </>
      )}

      {history.length > 0 && (
        <div>
          <h3 className="label">{t('history')}</h3>
          {track.length > 1 && (
            <RouteMap
              className="mb-3 aspect-[16/10] w-full"
              styleUrl={null}
              label={t('history')}
              geometry={track.map((p) => [p.lng, p.lat])}
              points={[
                { ...track[0]!, kind: 'pickup' },
                { ...track[track.length - 1]!, kind: 'vehicle' },
              ]}
            />
          )}
          <ul className="space-y-1 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex gap-3">
                <span className="shrink-0 tabular-nums text-muted">{formatTime(h.createdAt, locale)}</span>
                <span>
                  {h.toStatus ? c(`rideStatus.${h.toStatus as 'assigned'}`) : h.type}
                  {h.note ? ` – ${h.note}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
