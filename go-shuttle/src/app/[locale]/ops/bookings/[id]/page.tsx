import { asc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PageTitle, Panel, TableWrap } from '@/components/app/ui';
import { PriceBreakdown } from '@/components/booking/price-breakdown';
import { BookingActions } from '@/components/ops/booking-actions';
import { BookingNotes, ChangeRequestPanel, PriceHistory, type ChangeRow } from '@/components/ops/booking-control';
import { statusTone } from '@/shared/status-tone';
import { requirePage } from '@/server/auth/guard';
import { can } from '@/server/auth/permissions';
import { adjustmentsFor } from '@/server/booking/adjustments';
import { openChangeRequest } from '@/server/booking/changes';
import { bookingNotes } from '@/server/booking/notes';
import { cancellationTerms } from '@/server/booking/service';
import { getDb } from '@/server/db';
import { bookings, companies, drivers, invoices, payments, rides, users, vehicleClasses, vehicles } from '@/server/db/schema';
import { stripeConfigured } from '@/server/env';
import { decrypt } from '@/server/security/crypto';
import { formatMoney } from '@/shared/money';
import { formatDateTime } from '@/shared/time';

export default async function Page({ params }: { params: Promise<{ locale: 'de' | 'en'; id: string }> }) {
  const { locale, id } = await params;
  const session = await requirePage(locale, 'ops.bookings');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = getDb();
  const [row] = await db
    .select({ b: bookings, company: companies.name, vehicleClass: vehicleClasses.name })
    .from(bookings)
    .innerJoin(vehicleClasses, eq(vehicleClasses.id, bookings.vehicleClassId))
    .leftJoin(companies, eq(companies.id, bookings.companyId))
    .where(eq(bookings.id, id));
  if (!row) notFound();
  const { b } = row;
  const finance = can(session.user.role, 'ops.finance');
  const [rideRows, paymentRows, invoiceRows, terms, adjustments, change, notes] = await Promise.all([
    db.select({ r: rides, first: users.firstName, last: users.lastName, plate: vehicles.plate }).from(rides).leftJoin(drivers, eq(drivers.id, rides.driverId)).leftJoin(users, eq(users.id, drivers.userId)).leftJoin(vehicles, eq(vehicles.id, rides.vehicleId)).where(eq(rides.bookingId, id)).orderBy(asc(rides.leg)),
    finance ? db.select().from(payments).where(eq(payments.bookingId, id)).orderBy(asc(payments.createdAt)) : Promise.resolve([]),
    finance ? db.select().from(invoices).where(eq(invoices.bookingId, id)) : Promise.resolve([]),
    cancellationTerms(b),
    adjustmentsFor(id),
    openChangeRequest(id),
    bookingNotes(id),
  ]);
  const tc = await getTranslations('booking.trip');
  const te = await getTranslations('booking.extras');
  const party = (p: number, l: number) => `${p} / ${l}`;
  const journey = (pickup: string, stops: { address: string }[], dropoff: string | null) => [pickup, ...stops.map((s) => s.address), dropoff ?? ''].filter(Boolean).join(' → ');
  const changeRow: ChangeRow | null = change && {
    id: change.id,
    createdAt: change.createdAt.toISOString(),
    message: change.message,
    grossCents: change.price.grossCents,
    rows: [
      { label: tc('date'), before: formatDateTime(b.pickupAt, locale), after: formatDateTime(change.data.pickupAt, locale) },
      ...(b.returnAt || change.data.returnAt ? [{ label: tc('returnDate'), before: b.returnAt ? formatDateTime(b.returnAt, locale) : '—', after: change.data.returnAt ? formatDateTime(change.data.returnAt, locale) : '—' }] : []),
      { label: tc('pickup'), before: journey(b.pickup.address, b.stops, b.dropoff?.address ?? null), after: journey(change.data.pickup.address, change.data.stops, change.data.dropoff?.address ?? null) },
      { label: `${tc('passengers')} / ${tc('luggage')}`, before: party(b.passengerCount, b.luggageCount), after: party(change.data.passengers, change.data.luggage) },
      ...(b.flightNumber || change.data.flightNumber ? [{ label: te('flight'), before: b.flightNumber ?? '—', after: change.data.flightNumber ?? '—' }] : []),
    ],
  };
  const t = await getTranslations('ops.bookings');
  const c = await getTranslations('common');
  const signature = (value: string | null) => {
    try {
      return value ? decrypt(value) : null;
    } catch {
      return null;
    }
  };
  const info: [string, string | null | undefined][] = [
    [t('pickup'), formatDateTime(b.pickupAt, locale)],
    [t('route'), [b.pickup.address, ...b.stops.map((s) => s.address), b.dropoff?.address ?? `${b.durationHours} h`].join(' → ')],
    [t('contact'), `${b.contactName} · ${b.contactEmail} · ${b.contactPhone}`],
    [t('passenger'), b.passengerName ? `${b.passengerName} ${b.passengerPhone ?? ''}` : null],
    [t('company'), row.company],
    [t('flight'), b.flightNumber],
    [t('extras'), b.extras.map((e) => `${e.quantity}× ${e.code}`).join(', ')],
    [t('waiting'), b.extraWaitingMinutes ? String(b.extraWaitingMinutes) : null],
    [t('wishes'), b.wishes],
    [t('source'), b.source],
    [t('requested'), b.cancellationRequestedAt && b.status !== 'cancelled' ? `${formatDateTime(b.cancellationRequestedAt, locale)} – ${b.cancellationReason ?? ''}` : null],
  ];
  return (
    <>
      <PageTitle title={b.reference}>
        <span className={`badge ${statusTone(b.status)}`}>{c(`bookingStatus.${b.status}`)}</span>
        <span className={`badge ${statusTone(b.paymentStatus)}`}>{c(`paymentStatus.${b.paymentStatus}`)}</span>
        <span className="badge badge-neutral">{c(`paymentMethod.${b.paymentMethod}`)}</span>
      </PageTitle>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          {changeRow && <ChangeRequestPanel id={b.id} request={changeRow} currentGrossCents={b.grossCents} />}
          <Panel>
            <dl>
              {info.filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="grid gap-1 border-b border-line py-2.5 last:border-0 sm:grid-cols-[11rem_1fr]">
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          {rideRows.length > 0 && (
            <Panel title={(await getTranslations('booking.confirmation'))('rides')}>
              <TableWrap>
                <table className="table">
                  <tbody>
                    {rideRows.map(({ r, first, last, plate }) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap">{formatDateTime(r.pickupAt, locale)}</td>
                        <td>
                          {first ? `${first} ${last}` : '—'}
                          <span className="block text-muted">{plate ?? '—'}</span>
                        </td>
                        <td>
                          <span className={`badge ${statusTone(r.status)}`}>{c(`rideStatus.${r.status}`)}</span>
                        </td>
                        <td>
                          {r.odometerStartKm != null && `${t('odometer')}: ${r.odometerStartKm} → ${r.odometerEndKm ?? '…'}`}
                          {r.waitingMinutes > 0 && <span className="block">{t('waiting')}: {r.waitingMinutes}</span>}
                          {signature(r.signatureEnc) && (
                            <span className="mt-1 block">
                              <span className="text-muted">{t('signature')}: {r.signedByName}</span>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={signature(r.signatureEnc)!} alt={t('signature')} className="mt-1 h-14 border border-line" />
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </Panel>
          )}
          {(paymentRows.length > 0 || invoiceRows.length > 0) && (
            <Panel title={c('paymentMethod.online')}>
              <ul className="divide-y divide-line text-sm">
                {paymentRows.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2">
                    <span>
                      {formatDateTime(p.createdAt, locale)} · {p.provider} {p.note && `· ${p.note}`}
                    </span>
                    <span>
                      {formatMoney(p.amountCents, locale)} <span className={`badge ${statusTone(p.status)}`}>{c(`paymentStatus.${p.status}`)}</span>
                    </span>
                  </li>
                ))}
                {invoiceRows.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3 py-2">
                    <a className="text-royal-500 underline underline-offset-4" href={`/api/invoices/${i.id}/pdf`}>
                      {i.number}
                    </a>
                    <span>{formatMoney(i.grossCents, locale)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="space-y-6">
          <Panel title={row.vehicleClass[locale]}>
            <PriceBreakdown lines={b.lines} grossCents={b.grossCents} netCents={b.netCents} vatCents={b.vatCents} vatRate={b.vatRatePercent} voucherCents={b.voucherCents} />
          </Panel>
          <BookingActions id={b.id} status={b.status} paymentStatus={b.paymentStatus} grossCents={b.grossCents} suggestedFeeCents={b.cancellationRequestedAt ? terms.feeCents : 0} canRecordPayment={finance} onlinePayments={stripeConfigured()} />
          <PriceHistory
            id={b.id}
            grossCents={b.grossCents}
            editable={!['cancelled', 'rejected', 'quote_requested'].includes(b.status)}
            rows={adjustments.map((a) => ({ id: a.id, kind: a.kind, deltaCents: a.deltaCents, oldGrossCents: a.oldGrossCents, newGrossCents: a.newGrossCents, reason: a.reason, status: a.status, createdAt: a.createdAt.toISOString() }))}
          />
          <BookingNotes id={b.id} notes={notes.map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt.toISOString(), author: [n.firstName, n.lastName].filter(Boolean).join(' ') || '—' }))} />
        </div>
      </div>
    </>
  );
}
