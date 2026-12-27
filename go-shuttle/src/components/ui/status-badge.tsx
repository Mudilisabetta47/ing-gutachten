'use client';

import { useTranslations } from 'next-intl';

const TONE: Record<string, string> = {
  confirmed: 'badge-green', completed: 'badge-green', paid: 'badge-green', accepted: 'badge-green', active: 'badge-green', resolved: 'badge-green', sent: 'badge-green',
  pending_payment: 'badge-amber', pending_approval: 'badge-amber', quote_requested: 'badge-amber', processing: 'badge-amber', open: 'badge-amber', unassigned: 'badge-amber', on_leave: 'badge-amber', maintenance: 'badge-amber', in_repair: 'badge-amber', pending: 'badge-amber', warn: 'badge-amber', issued: 'badge-amber',
  cancelled: 'badge-red', rejected: 'badge-red', failed: 'badge-red', suspended: 'badge-red', not_drivable: 'badge-red', block: 'badge-red',
  en_route: 'badge-blue', arrived: 'badge-blue', passenger_on_board: 'badge-blue', in_progress: 'badge-blue', destination_reached: 'badge-blue', assigned: 'badge-blue',
};

export const statusTone = (status: string) => TONE[status] ?? 'badge-neutral';

export function StatusBadge({ kind, status }: { kind: 'booking' | 'payment' | 'ride'; status: string }) {
  const t = useTranslations('common');
  const key = `${kind}Status.${status}` as Parameters<typeof t>[0];
  return <span className={`badge ${statusTone(status)}`}>{t.has(key) ? t(key) : status}</span>;
}
