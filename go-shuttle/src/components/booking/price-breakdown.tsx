import { useLocale, useTranslations } from 'next-intl';
import type { PriceLine } from '@/server/db/schema';
import { formatMoney } from '@/shared/money';

export function PriceBreakdown({ lines, grossCents, netCents, vatCents, vatRate, voucherCents = 0 }: { lines: PriceLine[]; grossCents: number | null; netCents: number | null; vatCents: number | null; vatRate: number | null; voucherCents?: number }) {
  const t = useTranslations('booking.summary');
  const common = useTranslations('common.state');
  const locale = useLocale() === 'de' ? 'de' : 'en';
  if (grossCents == null) {
    return (
      <div className="flex justify-between gap-4 border-t border-line pt-3 font-medium">
        <span>{t('total')}</span>
        <span>{common('onRequest')}</span>
      </div>
    );
  }
  return (
    <dl className="text-sm">
      {lines.map((l, i) => (
        <div key={`${l.code}-${i}`} className="flex justify-between gap-4 py-1">
          <dt className="text-muted">{l.label[locale]}</dt>
          <dd className={`shrink-0 ${l.amountCents < 0 ? 'text-ok' : ''}`}>{formatMoney(l.amountCents, locale)}</dd>
        </div>
      ))}
      <div className="mt-2 flex justify-between gap-4 border-t border-line pt-3 text-lg font-medium">
        <dt>{t('total')}</dt>
        <dd className="tabular-nums">{formatMoney(grossCents, locale)}</dd>
      </div>
      {voucherCents > 0 && (
        <>
          <div className="flex justify-between gap-4 py-1">
            <dt className="text-muted">{t('voucher')}</dt>
            <dd className="shrink-0 text-ok">{formatMoney(-voucherCents, locale)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-1 font-medium">
            <dt>{t('due')}</dt>
            <dd>{formatMoney(Math.max(0, grossCents - voucherCents), locale)}</dd>
          </div>
        </>
      )}
      {netCents != null && vatCents != null && (
        <div className="flex justify-between gap-4 text-xs text-muted">
          <dt>
            {t('net')} {formatMoney(netCents, locale)}
          </dt>
          <dd>
            {t('vat', { rate: vatRate ?? 19 })} {formatMoney(vatCents, locale)}
          </dd>
        </div>
      )}
    </dl>
  );
}
