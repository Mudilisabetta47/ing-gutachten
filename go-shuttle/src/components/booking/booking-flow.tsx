'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/components/motion/use-reduced-motion';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import type { ClassPrice, GeoPoint, QuoteRequestData, StoredRoute } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';
import { berlinParts, berlinToUtc, formatDateTime, formatTime } from '@/shared/time';
import { api, ApiClientError } from '../api';
import { RouteMap, type MapPoint } from '../map/route-map';
import { Frame } from '../media/frame';
import { Icon } from '../ui/icon';
import { useErrorMessage } from '../ui/use-error';
import { AddressInput } from './address-input';
import { loadDraft, saveDraft, type Draft } from './draft';
import type { FleetClass } from '../site/fleet-showcase';
import { PriceBreakdown } from './price-breakdown';

type Quote = {
  id: string;
  expiresAt: string;
  request: QuoteRequestData;
  route: StoredRoute | null;
  returnRoute: StoredRoute | null;
  serviceAreaOk: boolean;
  prices: ClassPrice[];
  voucher: { code: string; balanceCents: number } | null;
};

export type BookingFlowProps = {
  /** Where to continue after booking. */
  context?: 'public' | 'business' | 'ops';
  /** Appended to API calls, e.g. when staff book for a company. */
  apiQuery?: string;
  classes: FleetClass[];
  extras: { code: string; name: string; priceCents: number; maxQuantity: number }[];
  paymentOnline: boolean;
  freeCancellationHours: number;
  mapStyleUrl: string | null;
  user: { name: string; email: string; phone: string } | null;
  company: {
    name: string;
    invoiceEnabled: boolean;
    costCenters: { id: string; label: string }[];
    defaultCostCenterId: string | null;
    passengers: { id: string; name: string; phone: string }[];
  } | null;
};

const STEPS = ['trip', 'route', 'vehicle', 'extras', 'customer', 'payment'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const todayIso = () => berlinParts(new Date()).isoDate;

export function BookingFlow(props: BookingFlowProps) {
  const t = useTranslations('booking');
  const c = useTranslations('common');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  const router = useRouter();
  const reduced = useReducedMotion();
  const message = useErrorMessage();

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [tripType, setTripType] = useState<'one_way' | 'return' | 'hourly'>('one_way');
  const [pickup, setPickup] = useState<GeoPoint | null>(null);
  const [dropoff, setDropoff] = useState<GeoPoint | null>(null);
  const [stops, setStops] = useState<{ key: number; point: GeoPoint | null }[]>([]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('');
  const [hours, setHours] = useState(4);
  const [passengers, setPassengers] = useState(1);
  const [luggage, setLuggage] = useState(1);

  const [quote, setQuote] = useState<Quote | null>(null);
  const [classCode, setClassCode] = useState<string | null>(null);
  const [extraQty, setExtraQty] = useState<Record<string, number>>({});
  const [flight, setFlight] = useState('');
  const [waiting, setWaiting] = useState(0);
  const [wishes, setWishes] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [discount, setDiscount] = useState<string | null>(null);

  const [customerType, setCustomerType] = useState<'private' | 'business'>(props.company ? 'business' : 'private');
  const [contactName, setContactName] = useState(props.user?.name ?? '');
  const [contactEmail, setContactEmail] = useState(props.user?.email ?? '');
  const [contactPhone, setContactPhone] = useState(props.user?.phone ?? '');
  const [companyName, setCompanyName] = useState('');
  const [street, setStreet] = useState('');
  const [zip, setZip] = useState('');
  const [city, setCity] = useState('');
  const [otherPassenger, setOtherPassenger] = useState(false);
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [passengerId, setPassengerId] = useState('');
  const [costCenterId, setCostCenterId] = useState(props.company?.defaultCostCenterId ?? '');
  const [method, setMethod] = useState<'online' | 'invoice'>(props.company?.invoiceEnabled ? 'invoice' : 'online');
  const [accepted, setAccepted] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const idempotency = useRef('');
  const heading = useRef<HTMLHeadingElement>(null);

  // Prefill from the homepage bar, service pages or "book again".
  useEffect(() => {
    const draft: Draft | null = loadDraft();
    idempotency.current = crypto.randomUUID();
    if (!draft) return;
    if (draft.tripType) setTripType(draft.tripType);
    if (draft.pickup) setPickup(draft.pickup);
    if (draft.dropoff) setDropoff(draft.dropoff);
    if (draft.stops) setStops(draft.stops.map((point, key) => ({ key, point })));
    if (draft.date) setDate(draft.date);
    if (draft.time) setTime(draft.time);
    if (draft.passengers) setPassengers(draft.passengers);
    if (draft.luggage != null) setLuggage(draft.luggage);
    if (draft.durationHours) setHours(draft.durationHours);
    if (draft.classCode) setClassCode(draft.classCode);
  }, []);

  useEffect(() => {
    saveDraft({ tripType, pickup, dropoff, stops: stops.map((s) => s.point), date, time, passengers, luggage, durationHours: hours, classCode: classCode ?? undefined });
  }, [tripType, pickup, dropoff, stops, date, time, passengers, luggage, hours, classCode]);

  const go = (next: number) => {
    setError('');
    setShowErrors(false);
    setDirection(next > step ? 1 : -1);
    setStep(next);
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      heading.current?.focus({ preventScroll: true });
    });
  };

  const requestQuote = useCallback(
    async (discountCode: string | null = discount) => {
      const result = await api<Quote>(`/api/quotes${props.apiQuery ?? ''}`, {
        body: {
          tripType,
          pickup,
          dropoff: tripType === 'hourly' ? null : dropoff,
          stops: tripType === 'hourly' ? [] : stops.flatMap((s) => (s.point ? [s.point] : [])),
          pickupAt: `${date}T${time}`,
          returnAt: tripType === 'return' ? `${returnDate}T${returnTime}` : null,
          durationHours: tripType === 'hourly' ? hours : null,
          passengers,
          luggage,
          extras: Object.entries(extraQty).map(([code, quantity]) => ({ code, quantity })),
          extraWaitingMinutes: waiting,
          discountCode,
        },
      });
      setQuote(result);
      return result;
    },
    [tripType, pickup, dropoff, stops, date, time, returnDate, returnTime, hours, passengers, luggage, extraQty, waiting, discount, props.apiQuery],
  );

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await task();
    } catch (err) {
      setError(message(err));
      if (err instanceof ApiClientError && ['quote_expired', 'price_changed'].includes(err.code)) {
        await requestQuote().catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  };

  const tripValid =
    Boolean(pickup) &&
    (tripType === 'hourly' || (Boolean(dropoff) && stops.every((s) => s.point))) &&
    Boolean(date && time) &&
    (tripType !== 'return' || Boolean(returnDate && returnTime));

  const fits = (c2: FleetClass) => passengers <= c2.maxPassengers && luggage <= c2.maxLuggage;
  const price = quote?.prices.find((p) => p.code === classCode) ?? null;
  const chosenClass = props.classes.find((x) => x.code === classCode) ?? null;
  const onRequest = price != null && price.grossCents == null;
  const voucherCents = quote?.voucher && price?.grossCents != null ? Math.min(quote.voucher.balanceCents, price.grossCents) : 0;
  const covered = price?.grossCents != null && voucherCents >= price.grossCents;
  const [duplicate, setDuplicate] = useState(false);
  const business = customerType === 'business';

  const next = (e: FormEvent) => {
    e.preventDefault();
    const current = STEPS[step];
    if (current === 'trip') {
      if (!tripValid) return setShowErrors(true);
      void run(async () => {
        await requestQuote();
        go(1);
      });
    } else if (current === 'route') {
      go(2);
    } else if (current === 'vehicle') {
      if (!classCode || !chosenClass || !fits(chosenClass)) return setShowErrors(true);
      go(3);
    } else if (current === 'extras') {
      void run(async () => {
        await requestQuote();
        go(4);
      });
    } else if (current === 'customer') {
      go(5);
    } else {
      if (!accepted) return setShowErrors(true);
      void run(() => submit());
    }
  };

  const submit = async (allowDuplicate = false) => {
    setDuplicate(false);
    const needsBilling = !(business && props.company) && street && zip && city;
    const result = await api<{ reference: string; token: string; checkoutUrl: string | null; bookingId?: string }>(`/api/bookings${props.apiQuery ?? ''}`, {
      body: {
        quoteId: quote!.id,
        vehicleClass: classCode,
        customerType,
        contactName,
        contactEmail,
        contactPhone,
        passengerName: otherPassenger ? passengerName || null : null,
        passengerPhone: otherPassenger ? passengerPhone || null : null,
        billingAddress: needsBilling ? { company: business ? companyName : undefined, name: contactName, street, zip, city, country: 'DE' } : null,
        flightNumber: flight || null,
        wishes: wishes || null,
        paymentMethod: method,
        costCenterId: business && costCenterId ? costCenterId : null,
        passengerDirectoryId: business && otherPassenger && passengerId ? passengerId : null,
        acceptTerms: true,
        idempotencyKey: idempotency.current,
        locale,
        allowDuplicate,
      },
    }).catch((err: unknown) => {
      if (err instanceof ApiClientError && err.code === 'possible_duplicate') setDuplicate(true);
      throw err;
    });
    try {
      sessionStorage.removeItem('gs.booking.draft');
    } catch {
      /* ignore */
    }
    if (result.checkoutUrl) window.location.assign(result.checkoutUrl);
    else if (props.context === 'ops' && result.bookingId) router.push({ pathname: '/ops/bookings/[id]', params: { id: result.bookingId } });
    else if (props.context === 'business') router.push({ pathname: '/business/bookings/[reference]', params: { reference: result.reference } });
    else router.push({ pathname: '/booking/[reference]', params: { reference: result.reference }, query: { token: result.token } });
  };

  const mapPoints: MapPoint[] = [
    ...(pickup ? [{ lat: pickup.lat, lng: pickup.lng, kind: 'pickup' as const }] : []),
    ...(tripType === 'hourly' ? [] : stops.flatMap((s) => (s.point ? [{ lat: s.point.lat, lng: s.point.lng, kind: 'stop' as const }] : []))),
    ...(dropoff && tripType !== 'hourly' ? [{ lat: dropoff.lat, lng: dropoff.lng, kind: 'dropoff' as const }] : []),
  ];

  const submitLabel = onRequest
    ? t('payment.submitRequest')
    : method === 'invoice'
      ? t('payment.submitInvoice')
      : props.paymentOnline && !covered
        ? t('payment.submitPay')
        : t('payment.submitBook');

  const slide = {
    enter: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: 40 * d }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => (reduced ? { opacity: 0 } : { opacity: 0, x: -40 * d }),
  };

  return (
    <div className="wrap pb-32 pt-28 md:pt-32">
      <h1 className="sr-only">{t('title')}</h1>
      <nav aria-label={t('stepOf', { current: step + 1, total: STEPS.length })}>
        <ol className="grid grid-cols-6 gap-1.5">
          {STEPS.map((key, i) => (
            <li key={key}>
              <button type="button" disabled={i > step} onClick={() => go(i)} aria-current={i === step ? 'step' : undefined} className="block w-full text-left disabled:cursor-default">
                <span className="relative block h-0.5 bg-line">
                  <motion.span className="absolute inset-0 origin-left bg-royal-500" initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: reduced ? 0 : 0.6, ease: [0.76, 0, 0.24, 1] }} />
                </span>
                <span className={`mt-2 hidden text-sm sm:block ${i === step ? 'font-medium' : 'text-muted'}`}>{t(`steps.${key}`)}</span>
                <span className="sr-only sm:hidden">{t(`steps.${key}`)}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-20">
        <form onSubmit={next} className="min-w-0">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div key={step} custom={direction} variants={slide} initial="enter" animate="center" exit="exit" transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
              <p className="eyebrow">{t('stepOf', { current: step + 1, total: STEPS.length })}</p>
              <h2 ref={heading} tabIndex={-1} className="h2 mt-1 focus:outline-none">
                {t(`${STEPS[step]!}.heading`)}
              </h2>

              {step === 0 && (
                <div className="mt-8 space-y-5">
                  <Segmented
                    label={t('trip.heading')}
                    value={tripType}
                    onChange={setTripType}
                    options={[
                      ['one_way', c('tripType.one_way')],
                      ['return', c('tripType.return')],
                      ['hourly', c('tripType.hourly')],
                    ]}
                  />
                  <AddressInput label={t('trip.pickup')} value={pickup} onChange={setPickup} error={showErrors && !pickup ? t('trip.addressRequired') : undefined} />
                  {tripType !== 'hourly' && (
                    <>
                      {stops.map((stop, i) => (
                        <div key={stop.key} className="flex items-end gap-2">
                          <div className="flex-1">
                            <AddressInput label={t('trip.stop', { number: i + 1 })} value={stop.point} onChange={(point) => setStops((all) => all.map((s) => (s.key === stop.key ? { ...s, point } : s)))} error={showErrors && !stop.point ? t('trip.addressRequired') : undefined} />
                          </div>
                          <button type="button" className="btn btn-secondary !w-12 !px-0" aria-label={t('trip.removeStop')} onClick={() => setStops((all) => all.filter((s) => s.key !== stop.key))}>
                            <Icon name="close" />
                          </button>
                        </div>
                      ))}
                      {stops.length < 5 && (
                        <button type="button" className="link-arrow text-royal-500" onClick={() => setStops((all) => [...all, { key: Date.now(), point: null }])}>
                          <Icon name="plus" size={16} /> {t('trip.addStop')}
                        </button>
                      )}
                      <AddressInput label={t('trip.dropoff')} icon="flag" value={dropoff} onChange={setDropoff} error={showErrors && !dropoff ? t('trip.addressRequired') : undefined} />
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <Field label={t('trip.date')}>
                      <input type="date" className="input" required min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
                    </Field>
                    <Field label={t('trip.time')}>
                      <input type="time" className="input" required value={time} onChange={(e) => setTime(e.target.value)} />
                    </Field>
                    {tripType === 'return' && (
                      <>
                        <Field label={t('trip.returnDate')}>
                          <input type="date" className="input" required min={date || todayIso()} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
                        </Field>
                        <Field label={t('trip.returnTime')}>
                          <input type="time" className="input" required value={returnTime} onChange={(e) => setReturnTime(e.target.value)} />
                        </Field>
                      </>
                    )}
                    {tripType === 'hourly' && (
                      <Field label={t('trip.duration')} className="col-span-2">
                        <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                          {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </Field>
                    )}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Stepper label={t('trip.passengers')} value={passengers} min={1} max={60} onChange={setPassengers} />
                    <Stepper label={t('trip.luggage')} value={luggage} min={0} max={80} onChange={setLuggage} />
                  </div>
                  {showErrors && !(date && time) && <p className="field-error">{t('trip.dateRequired')}</p>}
                </div>
              )}

              {step === 1 && quote && (
                <div className="mt-8">
                  <RouteMap points={mapPoints} geometry={quote.route?.geometry} styleUrl={props.mapStyleUrl} label={t('route.map', { from: pickup?.address ?? '', to: dropoff?.address ?? '' })} className="aspect-[16/10] w-full" />
                  {quote.request.tripType === 'hourly' ? (
                    <p className="lead mt-6">{t('route.hourly', { pickup: quote.request.pickup.address, hours: quote.request.durationHours ?? hours })}</p>
                  ) : quote.route ? (
                    <dl className="mt-6 border-t border-navy-900">
                      {[quote.route, quote.returnRoute].map((r, i) =>
                        r ? (
                          <div key={i} className="grid grid-cols-2 gap-4 border-b border-line py-4">
                            <div>
                              <dt className="eyebrow">
                                {t('route.distance')}
                                {quote.returnRoute && ` · ${i ? t('route.return') : t('route.outbound')}`}
                              </dt>
                              <dd className="mt-1 text-3xl font-medium tracking-tight">{(r.distanceM / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km</dd>
                            </div>
                            <div>
                              <dt className="eyebrow">{t('route.duration')}</dt>
                              <dd className="mt-1 text-3xl font-medium tracking-tight">
                                {Math.floor(r.durationS / 3600)}:{pad(Math.round((r.durationS % 3600) / 60) % 60)} h
                              </dd>
                              <dd className="mt-1 text-xs text-muted">{r.estimated ? t('route.estimate') : r.trafficAware ? t('route.traffic') : t('route.noTraffic')}</dd>
                            </div>
                          </div>
                        ) : null,
                      )}
                    </dl>
                  ) : (
                    <p className="mt-6 border-l-2 border-warn bg-warn/10 p-4 text-warn">{t('route.unavailable')}</p>
                  )}
                  <p className={`mt-4 text-sm ${quote.serviceAreaOk ? 'text-ok' : 'text-warn'}`}>{quote.serviceAreaOk ? t('route.inside') : t('route.outside')}</p>
                </div>
              )}

              {step === 2 && quote && (
                <fieldset className="mt-8 border-t border-navy-900">
                  <legend className="sr-only">{t('vehicle.heading')}</legend>
                  {props.classes.map((item) => {
                    const p = quote.prices.find((x) => x.code === item.code);
                    const tooSmall = !fits(item);
                    const selected = classCode === item.code;
                    return (
                      <label key={item.code} className={`relative grid cursor-pointer grid-cols-[6.5rem_1fr] items-center gap-4 border-b border-line py-4 transition-colors sm:grid-cols-[11rem_1fr_auto] sm:gap-6 ${selected ? 'bg-mist' : 'hover:bg-mist/60'} ${tooSmall ? 'cursor-not-allowed opacity-45' : ''}`}>
                        <input type="radio" name="vehicle" className="peer sr-only" value={item.code} checked={selected} disabled={tooSmall} onChange={() => setClassCode(item.code)} />
                        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-0.5 bg-royal-500 transition-transform duration-500 ease-out-expo ${selected ? 'scale-y-100' : 'scale-y-0'}`} />
                        <span aria-hidden="true" className="pointer-events-none absolute inset-0 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-royal-500" />
                        <Frame src={item.photo} alt="" label="" sizes="176px" className="ml-3 aspect-[3/2]" />
                        <span className="min-w-0">
                          <span className="block text-lg font-medium">{item.name}</span>
                          <span className="mt-0.5 block text-sm text-muted">{t('vehicle.capacity', { passengers: item.maxPassengers, luggage: item.maxLuggage })}</span>
                          {tooSmall && <span className="mt-1 block text-sm text-bad">{t('vehicle.tooSmall')}</span>}
                          {p?.onRequestReason && <span className="mt-1 block text-sm text-warn">{t(`vehicle.reasons.${p.onRequestReason}` as 'vehicle.reasons.no_rates')}</span>}
                        </span>
                        <span className="col-span-2 pr-3 text-right sm:col-span-1">
                          {p?.grossCents != null ? (
                            <>
                              <span className="block text-2xl font-medium tracking-tight">{formatMoney(p.grossCents, locale)}</span>
                              <span className="block text-xs text-muted">
                                {p.fixedRoute ? `${t('vehicle.fixed')} · ` : ''}
                                {t('vehicle.inclVat', { rate: p.vatRatePercent })}
                              </span>
                            </>
                          ) : (
                            <span className="text-base font-medium">{t('vehicle.onRequest')}</span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                  {showErrors && <p className="field-error pt-3">{t('vehicle.heading')}</p>}
                </fieldset>
              )}

              {step === 3 && (
                <div className="mt-8 space-y-6">
                  {props.extras.length > 0 && (
                    <ul className="border-t border-navy-900">
                      {props.extras.map((extra) => {
                        const qty = extraQty[extra.code] ?? 0;
                        const set = (n: number) => setExtraQty((all) => ({ ...all, [extra.code]: n }));
                        return (
                          <li key={extra.code} className="flex items-center justify-between gap-4 border-b border-line py-4">
                            <span>
                              <span className="block text-lg font-medium">{extra.name}</span>
                              {extra.priceCents > 0 && <span className="text-sm text-muted">+ {formatMoney(extra.priceCents, locale)}</span>}
                            </span>
                            {extra.maxQuantity > 1 ? (
                              <Stepper label={t('extras.quantity', { name: extra.name })} value={qty} min={0} max={extra.maxQuantity} onChange={set} hideLabel />
                            ) : (
                              <input type="checkbox" className="size-6 accent-royal-500" checked={qty > 0} aria-label={extra.name} onChange={(e) => set(e.target.checked ? 1 : 0)} />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t('extras.flight')} hint={t('extras.flightHint')}>
                      <input className="input uppercase" maxLength={12} pattern="[A-Za-z0-9 ]*" value={flight} onChange={(e) => setFlight(e.target.value)} />
                    </Field>
                    <Field label={t('extras.waiting')} hint={t('extras.waitingHint')}>
                      <select className="input" value={waiting} onChange={(e) => setWaiting(Number(e.target.value))}>
                        {[0, 15, 30, 45, 60, 90, 120].map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label={t('extras.wishes')} hint={t('extras.wishesHint')}>
                    <textarea className="input" maxLength={1000} value={wishes} onChange={(e) => setWishes(e.target.value)} />
                  </Field>
                </div>
              )}

              {step === 4 && (
                <div className="mt-8 space-y-5">
                  <Segmented
                    label={t('customer.heading')}
                    value={customerType}
                    onChange={setCustomerType}
                    options={[
                      ['private', t('customer.private')],
                      ['business', t('customer.business')],
                    ]}
                  />
                  {!props.user && (
                    <p className="text-sm text-muted">
                      {t('customer.loginHint')}{' '}
                      <Link href="/auth/login" className="text-royal-500 underline underline-offset-4">
                        {c('actions.signIn')}
                      </Link>
                    </p>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={c('fields.name')} className="sm:col-span-2">
                      <input className="input" required minLength={2} autoComplete="name" value={contactName} onChange={(e) => setContactName(e.target.value)} />
                    </Field>
                    <Field label={c('fields.email')}>
                      <input type="email" className="input" required autoComplete="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                    </Field>
                    <Field label={c('fields.phone')}>
                      <input type="tel" className="input" required minLength={6} pattern="[+0-9 \(\)\/.\-]+" autoComplete="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
                    </Field>
                  </div>

                  {business && props.company ? (
                    <div className="space-y-4">
                      <p className="text-sm text-muted">{t('customer.companyBilling', { company: props.company.name })}</p>
                      {props.company.costCenters.length > 0 && (
                        <Field label={t('customer.costCenter')}>
                          <select className="input" value={costCenterId} onChange={(e) => setCostCenterId(e.target.value)}>
                            <option value="">{t('customer.noCostCenter')}</option>
                            {props.company.costCenters.map((cc) => (
                              <option key={cc.id} value={cc.id}>
                                {cc.label}
                              </option>
                            ))}
                          </select>
                        </Field>
                      )}
                    </div>
                  ) : (
                    <fieldset className="grid gap-4 sm:grid-cols-6">
                      <legend className="eyebrow mb-3">
                        {t('customer.billing')} ({c('state.optional')})
                      </legend>
                      {business && (
                        <Field label={c('fields.company')} className="sm:col-span-6">
                          <input className="input" required autoComplete="organization" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                        </Field>
                      )}
                      <Field label={c('fields.street')} className="sm:col-span-6">
                        <input className="input" required={business} autoComplete="street-address" value={street} onChange={(e) => setStreet(e.target.value)} />
                      </Field>
                      <Field label={c('fields.zip')} className="sm:col-span-2">
                        <input className="input" required={business} autoComplete="postal-code" value={zip} onChange={(e) => setZip(e.target.value)} />
                      </Field>
                      <Field label={c('fields.city')} className="sm:col-span-4">
                        <input className="input" required={business} autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} />
                      </Field>
                    </fieldset>
                  )}

                  <label className="flex items-center gap-3">
                    <input type="checkbox" className="size-5 accent-royal-500" checked={otherPassenger} onChange={(e) => setOtherPassenger(e.target.checked)} />
                    <span>{t('customer.otherPassenger')}</span>
                  </label>
                  {otherPassenger && (
                    <fieldset className="grid gap-4 sm:grid-cols-2">
                      <legend className="eyebrow mb-3">{t('customer.passenger')}</legend>
                      {business && props.company && props.company.passengers.length > 0 && (
                        <Field label={t('customer.directory')} className="sm:col-span-2">
                          <select
                            className="input"
                            value={passengerId}
                            onChange={(e) => {
                              setPassengerId(e.target.value);
                              const p = props.company!.passengers.find((x) => x.id === e.target.value);
                              if (p) {
                                setPassengerName(p.name);
                                setPassengerPhone(p.phone);
                              }
                            }}
                          >
                            <option value="">—</option>
                            {props.company.passengers.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      )}
                      <Field label={t('customer.passengerName')}>
                        <input className="input" required value={passengerName} onChange={(e) => setPassengerName(e.target.value)} />
                      </Field>
                      <Field label={t('customer.passengerPhone')}>
                        <input type="tel" className="input" value={passengerPhone} onChange={(e) => setPassengerPhone(e.target.value)} />
                      </Field>
                    </fieldset>
                  )}
                </div>
              )}

              {step === 5 && quote && price && (
                <div className="mt-8 space-y-8">
                  <dl className="border-t border-navy-900">
                    {[
                      [t('trip.pickup'), quote.request.pickup.address],
                      ...quote.request.stops.map((s, i) => [t('trip.stop', { number: i + 1 }), s.address]),
                      ...(quote.request.dropoff ? [[t('trip.dropoff'), quote.request.dropoff.address]] : []),
                      [t('trip.date'), formatDateTime(quote.request.pickupAt, locale)],
                      ...(quote.request.returnAt ? [[t('trip.returnDate'), formatDateTime(quote.request.returnAt, locale)]] : []),
                      [t('steps.vehicle'), chosenClass?.name ?? ''],
                      [c('fields.name'), `${contactName}${otherPassenger && passengerName ? ` · ${passengerName}` : ''}`],
                      [c('fields.email'), contactEmail],
                    ].map(([k, v], i) => (
                      <div key={i} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[11rem_1fr]">
                        <dt className="text-muted">{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>

                  <div>
                    <label className="label" htmlFor="discount">
                      {t('payment.discount')}
                    </label>
                    <div className="flex gap-2">
                      <input id="discount" className="input max-w-56 uppercase" value={discountInput} onChange={(e) => setDiscountInput(e.target.value)} />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy || !discountInput.trim()}
                        onClick={() =>
                          void run(async () => {
                            const code = discountInput.trim();
                            await requestQuote(code);
                            setDiscount(code);
                          })
                        }
                      >
                        {t('payment.apply')}
                      </button>
                    </div>
                    {discount && (
                      <p className="mt-2 text-sm text-ok">
                        {quote.voucher ? t('payment.voucherApplied', { rest: formatMoney(quote.voucher.balanceCents - voucherCents, locale) }) : t('payment.applied')}
                      </p>
                    )}
                  </div>

                  {!onRequest && (
                    <fieldset>
                      <legend className="label">{t('payment.method')}</legend>
                      <div className="border-t border-navy-900">
                        {props.company?.invoiceEnabled && business && <Choice checked={method === 'invoice'} onChange={() => setMethod('invoice')} title={t('payment.invoice')} text={t('payment.invoiceHint')} />}
                        <Choice checked={method === 'online'} onChange={() => setMethod('online')} title={t('payment.online')} text={props.paymentOnline ? t('payment.onlineHint') : t('payment.unavailable')} />
                      </div>
                      <p className="mt-3 text-sm text-muted">{t('payment.free', { hours: props.freeCancellationHours })}</p>
                    </fieldset>
                  )}

                  <div>
                    <label className="flex items-start gap-3">
                      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-royal-500" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
                      <span className="text-sm leading-relaxed">{t('payment.accept')}</span>
                    </label>
                    <p className="mt-2 flex flex-wrap gap-x-5 pl-8 text-sm">
                      <Link href="/terms" target="_blank" className="text-royal-500 underline underline-offset-4">
                        {t('payment.terms')}
                      </Link>
                      <Link href="/cancellation" target="_blank" className="text-royal-500 underline underline-offset-4">
                        {t('payment.cancellation')}
                      </Link>
                      <Link href="/privacy" target="_blank" className="text-royal-500 underline underline-offset-4">
                        {t('payment.privacy')}
                      </Link>
                    </p>
                    {showErrors && !accepted && <p className="field-error">{t('payment.mustAccept')}</p>}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {error && (
            <div role="alert" className="mt-6 border-l-2 border-bad bg-bad/10 p-4 text-bad">
              <p>{error}</p>
              {duplicate && (
                <button type="button" className="btn btn-secondary btn-sm mt-3" disabled={busy} onClick={() => void run(() => submit(true))}>
                  {t('payment.duplicate')}
                </button>
              )}
            </div>
          )}

          <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6">
            {step > 0 ? (
              <button type="button" className="btn btn-secondary" onClick={() => go(step - 1)} disabled={busy}>
                <Icon name="arrowLeft" size={18} /> {c('actions.back')}
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? (step < 2 ? t('route.calculating') : c('state.loading')) : step === 5 ? submitLabel : step === 0 ? c('actions.calculate') : c('actions.continue')}
              {!busy && <Icon name="arrow" size={18} />}
            </button>
          </div>
        </form>

        <aside aria-label={t('summary.title')} className="lg:sticky lg:top-24 lg:self-start">
          <div className="border-t-2 border-navy-900 pt-4">
            <h2 className="text-lg font-medium">{t('summary.title')}</h2>
            {pickup && (
              <div className="mt-4 space-y-2 border-b border-line pb-4 text-sm">
                <p className="flex gap-2">
                  <Icon name="pin" size={18} className="shrink-0 text-royal-500" />
                  {pickup.address}
                </p>
                {tripType !== 'hourly' && dropoff && (
                  <p className="flex gap-2">
                    <Icon name="flag" size={18} className="shrink-0 text-royal-500" />
                    {dropoff.address}
                  </p>
                )}
                <p className="text-muted">
                  {[date && time ? formatDateTime(berlinToUtc(`${date}T${time}`), locale) : '', tripType === 'hourly' ? t('summary.hours', { count: hours }) : c(`tripType.${tripType}`), t('summary.passengers', { count: passengers }), t('summary.luggage', { count: luggage }), flight ? t('summary.flight', { number: flight.toUpperCase() }) : ''].filter(Boolean).join(' · ')}
                </p>
              </div>
            )}
            {price && chosenClass && (
              <motion.div key={`${price.code}-${price.grossCents}`} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
                <p className="mb-2 font-medium">{chosenClass.name}</p>
                <PriceBreakdown lines={price.lines} grossCents={price.grossCents} netCents={price.netCents} vatCents={price.vatCents} vatRate={price.vatRatePercent} voucherCents={voucherCents} />
                {quote && price.grossCents != null && <p className="mt-3 text-xs text-muted">{t('summary.expires', { time: formatTime(quote.expiresAt, locale) })}</p>}
              </motion.div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, hint, className = '', children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint block">{hint}</span>}
    </label>
  );
}

function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col border border-navy-900">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)} className={`min-h-12 px-3 text-sm font-medium transition-colors ${v === value ? 'bg-navy-900 text-white' : 'hover:bg-mist'}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Stepper({ label, value, min, max, onChange, hideLabel }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; hideLabel?: boolean }) {
  return (
    <div role="group" aria-label={label}>
      {!hideLabel && <span className="label">{label}</span>}
      <div className="flex min-h-12 items-center justify-between rounded-md border border-line">
        <button type="button" className="grid size-12 place-items-center disabled:opacity-30" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} −`}>
          <Icon name="minus" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          className="w-16 bg-transparent text-center text-lg font-medium [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = Math.round(Number(e.target.value));
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
        />
        <button type="button" className="grid size-12 place-items-center disabled:opacity-30" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} +`}>
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}

function Choice({ checked, onChange, title, text }: { checked: boolean; onChange: () => void; title: string; text: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 border-b border-line px-3 py-4 ${checked ? 'bg-mist' : ''}`}>
      <input type="radio" name="payment" className="mt-1 size-5 accent-royal-500" checked={checked} onChange={onChange} />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
    </label>
  );
}
