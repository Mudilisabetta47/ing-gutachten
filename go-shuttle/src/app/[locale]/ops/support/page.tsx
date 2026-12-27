import { getTranslations } from 'next-intl/server';
import { Empty, PageTitle, Panel } from '@/components/app/ui';
import { TicketReply } from '@/components/ops/misc-actions';
import { statusTone } from '@/components/ui/status-badge';
import { Link } from '@/i18n/navigation';
import { requirePage } from '@/server/auth/guard';
import { allTickets, ticketThread } from '@/server/support/service';
import { formatDateTime } from '@/shared/time';

export default async function Page({ params, searchParams }: { params: Promise<{ locale: 'de' | 'en' }>; searchParams: Promise<{ ticket?: string }> }) {
  const { locale } = await params;
  await requirePage(locale, 'ops.support');
  const t = await getTranslations('ops.support');
  const a = await getTranslations('account');
  const c = await getTranslations('common');
  const tickets = await allTickets();
  const id = (await searchParams).ticket;
  const selected = id && /^[0-9a-f-]{36}$/i.test(id) ? await ticketThread(id).catch(() => null) : null;
  return (
    <>
      <PageTitle title="Support" />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Panel>
          {tickets.length === 0 && <Empty>{c('state.empty')}</Empty>}
          <ul className="divide-y divide-line">
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <Link href={{ pathname: '/ops/support', query: { ticket: ticket.id } }} className={`flex items-center justify-between gap-3 py-3 ${selected?.ticket.id === ticket.id ? 'bg-mist' : 'hover:bg-mist'}`}>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{ticket.subject}</span>
                    <span className="block truncate text-sm text-muted">{ticket.contactName} · {formatDateTime(ticket.updatedAt, locale)}</span>
                  </span>
                  <span className={`badge ${statusTone(ticket.status)}`}>{a(`ticketStatus.${ticket.status}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          {!selected ? (
            <Empty>{t('select')}</Empty>
          ) : (
            <>
              <h2 className="text-lg font-medium">{selected.ticket.subject}</h2>
              <p className="text-sm text-muted">
                {selected.ticket.contactName} · <a href={`mailto:${selected.ticket.contactEmail}`} className="underline">{selected.ticket.contactEmail}</a>
              </p>
              <ul className="mt-4 space-y-2">
                {selected.messages.map((m) => (
                  <li key={m.id} className={`max-w-[85%] p-3 text-sm ${m.fromStaff ? 'ml-auto bg-royal-50' : 'bg-mist'}`}>
                    <p className="mb-1 text-xs text-muted">{formatDateTime(m.createdAt, locale)}</p>
                    <p className="whitespace-pre-line">{m.body}</p>
                  </li>
                ))}
              </ul>
              <TicketReply key={selected.ticket.id} id={selected.ticket.id} />
            </>
          )}
        </Panel>
      </div>
    </>
  );
}
