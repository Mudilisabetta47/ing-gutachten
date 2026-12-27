'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { Empty, Panel, TableWrap } from '../app/ui';

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

export function ApprovalList({ items }: { items: { id: string; reference: string; when: string; route: string; requester: string; price: string }[] }) {
  const t = useTranslations('business');
  const { busy, error, run } = useAction();
  if (!items.length) return <Empty>{t('noApprovals')}</Empty>;
  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div>
              <p className="font-medium">
                {b.reference} · {b.when} · {b.price}
              </p>
              <p className="text-sm text-muted">
                {b.requester}: {b.route}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void run(() => api('/api/business/approvals', { body: { bookingId: b.id, approve: true } }))}>
                {t('approve')}
              </button>
              <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => void run(() => api('/api/business/approvals', { body: { bookingId: b.id, approve: false } }))}>
                {t('reject')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Feedback error={error} />
    </>
  );
}

type Role = 'owner' | 'approver' | 'booker' | 'traveller';
const ROLES: Role[] = ['owner', 'approver', 'booker', 'traveller'];

export function TeamManager({
  members,
  passengers,
  centers,
  canManageMembers,
  canManageCenters,
  selfId,
}: {
  members: { userId: string; name: string; email: string; role: Role; requiresApproval: boolean; active: boolean; costCenterId: string | null; activated: boolean }[];
  passengers: { id: string; name: string; contact: string }[];
  centers: { id: string; code: string; name: string; active: boolean }[];
  canManageMembers: boolean;
  canManageCenters: boolean;
  selfId: string;
}) {
  const t = useTranslations('business');
  const c = useTranslations('common');
  const locale = useLocale();
  const { busy, error, notice, run } = useAction();
  const [role, setRole] = useState<Role>('booker');

  const patch = (userId: string, change: object) => void run(() => api('/api/business/members', { method: 'PATCH', body: { userId, ...change } }));
  const directory = (body: object, method = 'POST') => run(() => api('/api/business/directory', { method, body }));

  return (
    <div className="space-y-6">
      <Feedback error={error} notice={notice} />
      {canManageMembers && (
        <Panel title={t('members')}>
          <TableWrap>
            <table className="table">
              <thead>
                <tr>
                  <th>{c('fields.name')}</th>
                  <th>{t('role')}</th>
                  <th>{t('costCenter')}</th>
                  <th>{t('needsApproval')}</th>
                  <th>{t('active')}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.userId}>
                    <td>
                      <span className="font-medium">{m.name}</span>
                      <span className="block text-muted">{m.email}</span>
                      {!m.activated && <span className="badge badge-amber">{t('pendingInvite')}</span>}
                    </td>
                    <td>
                      <select className="input !min-h-9" aria-label={`${t('role')} ${m.name}`} value={m.role} disabled={busy || m.userId === selfId} onChange={(e) => patch(m.userId, { role: e.target.value })}>
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {t(`roles.${r}`)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select className="input !min-h-9" aria-label={`${t('costCenter')} ${m.name}`} value={m.costCenterId ?? ''} disabled={busy} onChange={(e) => patch(m.userId, { costCenterId: e.target.value || null })}>
                        <option value="">—</option>
                        {centers.filter((x) => x.active).map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.code}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input type="checkbox" className="size-5 accent-royal-500" aria-label={`${t('needsApproval')} ${m.name}`} checked={m.requiresApproval} disabled={busy} onChange={(e) => patch(m.userId, { requiresApproval: e.target.checked })} />
                    </td>
                    <td>
                      <input type="checkbox" className="size-5 accent-royal-500" aria-label={`${t('active')} ${m.name}`} checked={m.active} disabled={busy || m.userId === selfId} onChange={(e) => patch(m.userId, { active: e.target.checked })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          <form
            className="mt-5 grid gap-3 border-t border-line pt-5 md:grid-cols-5 md:items-end"
            onSubmit={(e) => {
              const data = values(e);
              const form = e.currentTarget;
              void run(async () => {
                await api('/api/business/members', { body: { ...data, role, costCenterId: null, locale } });
                form.reset();
              }, t('invited'));
            }}
          >
            <label>
              <span className="label">{c('fields.firstName')}</span>
              <input name="firstName" className="input" required />
            </label>
            <label>
              <span className="label">{c('fields.lastName')}</span>
              <input name="lastName" className="input" required />
            </label>
            <label>
              <span className="label">{c('fields.email')}</span>
              <input name="email" type="email" className="input" required />
            </label>
            <label>
              <span className="label">{t('role')}</span>
              <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.${r}`)}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary" disabled={busy}>
              {t('invite')}
            </button>
          </form>
        </Panel>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={t('directory')}>
          <ul className="mb-4 divide-y divide-line">
            {passengers.length === 0 && <li className="py-3 text-sm text-muted">{c('state.empty')}</li>}
            {passengers.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  {p.name} <span className="text-sm text-muted">{p.contact}</span>
                </span>
                <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => void directory({ kind: 'passenger', id: p.id }, 'DELETE')}>
                  {c('actions.delete')}
                </button>
              </li>
            ))}
          </ul>
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              const data = values(e);
              const form = e.currentTarget;
              void directory({ kind: 'passenger', ...data }).then((ok) => ok && form.reset());
            }}
          >
            <input name="firstName" className="input" required placeholder={c('fields.firstName')} aria-label={c('fields.firstName')} />
            <input name="lastName" className="input" required placeholder={c('fields.lastName')} aria-label={c('fields.lastName')} />
            <input name="email" type="email" className="input" placeholder={c('fields.email')} aria-label={c('fields.email')} />
            <input name="phone" type="tel" className="input" placeholder={c('fields.phone')} aria-label={c('fields.phone')} />
            <button className="btn btn-secondary sm:col-span-2" disabled={busy}>
              {t('addPassenger')}
            </button>
          </form>
        </Panel>

        <Panel title={t('costCenters')}>
          <ul className="mb-4 divide-y divide-line">
            {centers.filter((x) => x.active).map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <strong className="font-medium">{x.code}</strong> · {x.name}
                </span>
                {canManageCenters && (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void directory({ kind: 'costCenter', id: x.id }, 'DELETE')}>
                    {t('deactivate')}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {canManageCenters && (
            <form
              className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]"
              onSubmit={(e) => {
                const data = values(e);
                const form = e.currentTarget;
                void directory({ kind: 'costCenter', ...data }).then((ok) => ok && form.reset());
              }}
            >
              <input name="code" className="input" required placeholder={t('code')} aria-label={t('code')} />
              <input name="name" className="input" required placeholder={c('fields.name')} aria-label={c('fields.name')} />
              <button className="btn btn-secondary" disabled={busy}>
                {t('addCostCenter')}
              </button>
            </form>
          )}
        </Panel>
      </div>
    </div>
  );
}

export function ApiKeys({ keys }: { keys: { id: string; name: string; prefix: string; created: string; lastUsed: string | null; revoked: boolean }[] }) {
  const t = useTranslations('business');
  const c = useTranslations('common');
  const { busy, error, run } = useAction();
  const [secret, setSecret] = useState('');
  const [copied, setCopied] = useState(false);
  return (
    <Panel title={t('apiTitle')}>
      <p className="mb-4 max-w-2xl text-sm text-muted">{t('apiText')}</p>
      {secret && (
        <div className="mb-4 border border-navy-900 p-4">
          <p className="text-sm font-medium">{t('newKey')}</p>
          <code className="mt-2 block break-all bg-mist p-2 text-sm">{secret}</code>
          <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => void navigator.clipboard.writeText(secret).then(() => setCopied(true))}>
            {copied ? c('actions.copied') : c('actions.copy')}
          </button>
        </div>
      )}
      <ul className="mb-4 divide-y divide-line">
        {keys.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span>
              <span className="font-medium">{k.name}</span> <code className="text-sm text-muted">{k.prefix}…</code>
              <span className="block text-xs text-muted">
                {k.created}
                {k.lastUsed && ` · ${t('lastUsed')}: ${k.lastUsed}`}
              </span>
            </span>
            {k.revoked ? (
              <span className="badge badge-red">{t('revoked')}</span>
            ) : (
              <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => void run(() => api('/api/business/api-keys', { method: 'DELETE', body: { id: k.id } }))}>
                {c('actions.revoke')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          const data = values(e);
          const form = e.currentTarget;
          void run(async () => {
            const result = await api<{ secret: string }>('/api/business/api-keys', { body: data });
            setSecret(result.secret);
            setCopied(false);
            form.reset();
          });
        }}
      >
        <input name="name" className="input max-w-xs" required minLength={2} placeholder={t('keyName')} aria-label={t('keyName')} />
        <button className="btn btn-primary" disabled={busy}>
          {t('createKey')}
        </button>
      </form>
      <Feedback error={error} />
    </Panel>
  );
}
