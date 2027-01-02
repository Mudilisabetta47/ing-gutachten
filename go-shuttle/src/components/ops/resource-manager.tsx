'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { Field, RefOptions, ResourceMeta, ResourceRow } from '@/shared/resource';
import { formatMoney } from '@/shared/money';
import { api } from '../api';
import { Feedback } from '../app/feedback';
import { useAction } from '../app/use-action';
import { Empty, Panel, TableWrap } from '../app/ui';
import { statusTone } from '@/shared/status-tone';
import { DocumentsPanel } from './documents-panel';
import { PhotoPanel } from './photo-panel';
import { Drawer } from './drawer';

type FormValue = string | boolean | { de: string; en: string };

function initial(field: Field, row: ResourceRow | null): FormValue {
  const value = row?.[field.name];
  if (field.type === 'boolean') return row ? Boolean(value) : field.name === 'active' || field.name === 'bidirectional' || field.name === 'monthlyStatement';
  if (field.type === 'localized') return (value as { de: string; en: string }) ?? { de: '', en: '' };
  if (field.type === 'secret') return '';
  if (value == null) return field.type === 'select' && field.required ? field.options![0]! : '';
  if (field.type === 'money') return String((value as number) / 100);
  return String(value);
}

/** Converts form strings into the API's types. Empty becomes null. */
function serialise(field: Field, value: FormValue) {
  if (field.type === 'boolean' || field.type === 'localized') return value;
  const text = String(value).trim();
  if (text === '') return field.type === 'secret' ? undefined : null;
  if (field.type === 'int') return Number(text);
  if (field.type === 'decimal') return Number(text.replace(',', '.'));
  if (field.type === 'money') return Math.round(Number(text.replace(',', '.')) * 100);
  return text;
}

export function ResourceManager({ meta, rows, refs, extraActions, title }: { meta: ResourceMeta; rows: ResourceRow[]; refs: RefOptions; title?: string; extraActions?: (row: ResourceRow) => ReactNode }) {
  const t = useTranslations('ops');
  const c = useTranslations('common');
  const locale = useLocale();
  const { busy, error, run, setError } = useAction();
  const [editing, setEditing] = useState<ResourceRow | 'new' | null>(null);
  const [values, setValues] = useState<Record<string, FormValue>>({});
  const [search, setSearch] = useState('');

  const row = editing && editing !== 'new' ? editing : null;
  const columns = meta.fields.filter((f) => f.table);
  const heading = title ?? t(`resources.${meta.name}` as 'resources.vehicles');

  const open = (target: ResourceRow | 'new') => {
    setError('');
    setEditing(target);
    setValues(Object.fromEntries(meta.fields.map((f) => [f.name, initial(f, target === 'new' ? null : target)])));
  };

  const label = (name: string) => t(`fields.${name}` as 'fields.name');
  const option = (value: string) => (t.has(`options.${value}` as 'options.active') ? t(`options.${value}` as 'options.active') : value);
  const refLabel = (field: Field, value: unknown) => refs[field.ref!]?.find((o) => o.value === value)?.label ?? '—';

  const cell = (field: Field, item: ResourceRow) => {
    const value = item[field.name];
    if (value == null || value === '') return '—';
    if (field.type === 'money') return formatMoney(value as number, locale);
    if (field.type === 'boolean') return value ? c('state.yes') : c('state.no');
    if (field.type === 'ref') return refLabel(field, value);
    if (field.type === 'select') return <span className={`badge ${statusTone(String(value))}`}>{option(String(value))}</span>;
    if (field.type === 'localized') return (value as Record<string, string>)[locale === 'de' ? 'de' : 'en'];
    if (field.type === 'date') return new Date(`${value}T12:00:00Z`).toLocaleDateString(locale);
    if (field.type === 'datetime') return String(value).replace('T', ' ');
    const text = field.options ? option(String(value)) : String(value);
    return text.length > 60 ? `${text.slice(0, 60)}…` : text;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => Object.values(r).some((v) => String(typeof v === 'object' ? JSON.stringify(v) : v).toLowerCase().includes(q)));
  }, [rows, search]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(
      meta.fields
        .filter((f) => !f.readonly && !(row && f.createOnly))
        .map((f) => [f.name, serialise(f, values[f.name] ?? '')])
        .filter(([, v]) => v !== undefined),
    );
    // On create, omit empty optional values so database defaults apply.
    const payload = row ? body : Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null));
    const ok = await run(() => api(row ? `/api/ops/resources/${meta.name}/${row.id}` : `/api/ops/resources/${meta.name}`, { method: row ? 'PATCH' : 'POST', body: payload }));
    if (ok) setEditing(null);
  };

  const input = (field: Field) => {
    const value = values[field.name];
    const set = (v: FormValue) => setValues((all) => ({ ...all, [field.name]: v }));
    const disabled = !meta.canEdit || field.readonly || Boolean(row && field.createOnly);
    const required = field.required && !(row && field.createOnly);
    const common = { disabled, required, className: 'input' };
    if (field.type === 'boolean') {
      return <input type="checkbox" className="size-5 accent-royal-500" checked={Boolean(value)} disabled={disabled} onChange={(e) => set(e.target.checked)} />;
    }
    if (field.type === 'textarea') return <textarea {...common} value={String(value ?? '')} onChange={(e) => set(e.target.value)} />;
    if (field.type === 'localized') {
      const v = (value as { de: string; en: string }) ?? { de: '', en: '' };
      return (
        <span className="grid gap-2">
          {(['de', 'en'] as const).map((lang) => (
            <span key={lang} className="flex items-center gap-2">
              <span className="w-6 text-xs uppercase text-muted">{lang}</span>
              <input {...common} aria-label={`${label(field.name)} ${lang}`} value={v[lang]} onChange={(e) => set({ ...v, [lang]: e.target.value })} />
            </span>
          ))}
        </span>
      );
    }
    if (field.type === 'select' || field.type === 'ref' || field.options) {
      const options = field.type === 'ref' ? (refs[field.ref!] ?? []) : (field.options ?? []).map((o) => ({ value: o, label: option(o) }));
      return (
        <select {...common} value={String(value ?? '')} onChange={(e) => set(e.target.value)}>
          {(field.type === 'ref' || !required) && <option value="">—</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    const type = field.type === 'int' ? 'number' : field.type === 'date' ? 'date' : field.type === 'datetime' ? 'datetime-local' : field.type === 'email' ? 'email' : 'text';
    return (
      <input
        {...common}
        type={type}
        inputMode={field.type === 'money' || field.type === 'decimal' ? 'decimal' : undefined}
        min={type === 'number' ? field.min : undefined}
        max={type === 'number' ? field.max : undefined}
        placeholder={field.type === 'secret' && row ? String(row[field.name] || '') : undefined}
        autoComplete="off"
        value={String(value ?? '')}
        onChange={(e) => set(e.target.value)}
      />
    );
  };

  return (
    <Panel
      title={heading}
      action={
        <div className="flex gap-2">
          {rows.length > 8 && <input className="input !min-h-9 w-44" type="search" placeholder={c('actions.search')} aria-label={c('actions.search')} value={search} onChange={(e) => setSearch(e.target.value)} />}
          {meta.canCreate && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => open('new')}>
              {c('actions.create')}
            </button>
          )}
        </div>
      }
    >
      {filtered.length === 0 ? (
        <Empty>{c('state.empty')}</Empty>
      ) : (
        <TableWrap>
          <table className="table">
            <thead>
              <tr>
                {columns.map((f) => (
                  <th key={f.name}>{label(f.name)}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  {columns.map((f) => (
                    <td key={f.name}>{cell(f, item)}</td>
                  ))}
                  <td className="whitespace-nowrap text-right">
                    {extraActions?.(item)}
                    <button type="button" className="btn btn-secondary btn-sm ml-2" onClick={() => open(item)}>
                      {meta.canEdit ? c('actions.edit') : c('actions.open')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      )}

      <Drawer open={editing !== null} title={heading} onClose={() => setEditing(null)}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          {meta.fields.map((f) => (
            <label key={f.name} className={f.type === 'textarea' || f.type === 'localized' ? 'sm:col-span-2' : f.type === 'boolean' ? 'flex items-center gap-3' : ''}>
              {f.type === 'boolean' && input(f)}
              <span className={f.type === 'boolean' ? '' : 'label'}>{label(f.name)}</span>
              {f.type !== 'boolean' && input(f)}
            </label>
          ))}
          <div className="sm:col-span-2">
            <Feedback error={error} />
            {meta.canEdit && (
              <div className="mt-3 flex flex-wrap justify-between gap-3">
                <button className="btn btn-primary" disabled={busy}>
                  {busy ? c('state.saving') : c('actions.save')}
                </button>
                {row && meta.canDelete && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={busy}
                    onClick={async () => {
                      if (!window.confirm(`${c('actions.delete')}?`)) return;
                      if (await run(() => api(`/api/ops/resources/${meta.name}/${row.id}`, { method: 'DELETE' }))) setEditing(null);
                    }}
                  >
                    {c('actions.delete')}
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
        {row && meta.documents && <DocumentsPanel ownerType={meta.documents} ownerId={row.id} />}
        {row && meta.photo && meta.canEdit && <PhotoPanel classId={row.id} url={(rows.find((r) => r.id === row.id)?.photoUrl as string | null) ?? null} />}
      </Drawer>
    </Panel>
  );
}
