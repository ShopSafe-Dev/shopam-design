'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { trustApi, type RiskFlag, type StaffReport } from '@/lib/api/trust';
import { Badge, Card, Empty, ErrorBox, PageHeader, Spinner, errMsg, fmtDate, inputCls } from '../ui';

type Tab = 'reports' | 'flags';

const TARGET_LINK: Record<string, (id: string) => string> = {
  post: () => '',
  product: (id) => `/products/${id}`,
  shop: (id) => `/vendors/${id}`,
  user: () => '',
  // A shop's cancellation of a paid order: opens the order in Orders & accounts.
  order: (id) => `/staff-panel/moderation?order=${id.slice(0, 8)}`,
};

/** Reports from users and automatic scam flags on shops. A shop with an open flag gets no payouts until cleared. */
export default function StaffTrustPage() {
  const [tab, setTab] = useState<Tab>('reports');
  const [status, setStatus] = useState<'open' | 'all'>('open');
  const [reports, setReports] = useState<StaffReport[]>([]);
  const [flags, setFlags] = useState<RiskFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'reports') setReports(await trustApi.reports(status));
      else setFlags(await trustApi.flags(status));
    } catch (err) {
      setError(errMsg(err, 'Could not load.'));
    } finally {
      setLoading(false);
    }
  }, [tab, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy('');
    }
  };

  const noteBox = (id: string) => (
    <input
      className={`${inputCls} h-9`}
      placeholder="Note (optional)"
      value={notes[id] ?? ''}
      onChange={(e) => setNotes((n) => ({ ...n, [id]: e.target.value }))}
    />
  );

  return (
    <>
      <PageHeader
        title="Trust & safety"
        subtitle="Reports from users, and shops flagged by the scam rules. A flagged shop gets no payouts until you clear its flag."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['reports', 'flags'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
            {t === 'reports' ? 'Reports' : 'Shop flags'}
          </button>
        ))}
        <select aria-label="Show" className={`${inputCls} ml-auto !w-auto`} value={status} onChange={(e) => setStatus(e.target.value as 'open' | 'all')}>
          <option value="open">Open only</option>
          <option value="all">All</option>
        </select>
      </div>

      {error && <div className="mb-3"><ErrorBox message={error} /></div>}

      {loading ? (
        <Spinner />
      ) : tab === 'reports' ? (
        reports.length === 0 ? (
          <Card><Empty text="No reports." /></Card>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => {
              const link = TARGET_LINK[r.target_type]?.(r.target_id) ?? '';
              return (
                <Card key={r.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={r.status === 'open' ? 'amber' : r.status === 'actioned' ? 'green' : 'slate'}>{r.status}</Badge>
                    <span className="text-sm font-bold text-ink">{r.reason_label}</span>
                    {r.reports_on_target > 1 && <Badge tone="red">{r.reports_on_target} reports on this</Badge>}
                    <span className="ml-auto text-xs text-slate-500">{fmtDate(r.created_at)}</span>
                  </div>
                  <p className="text-sm text-ink">
                    {link ? <Link href={link} target="_blank" className="font-semibold hover:underline">{r.target_label}</Link> : <span className="font-semibold">{r.target_label}</span>}
                    {r.shop_name && <span className="text-slate-500"> · shop: {r.shop_name}</span>}
                  </p>
                  {r.details && <p className="whitespace-pre-wrap rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{r.details}</p>}
                  <p className="text-xs text-slate-500">Reported by {r.reporter_email}</p>
                  {r.status === 'open' ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <div className="min-w-[12rem] flex-1">{noteBox(r.id)}</div>
                      {busy === r.id && <Loader2 size={16} className="animate-spin text-slate-400" />}
                      <button disabled={!!busy} onClick={() => act(r.id, () => trustApi.act(r.id, 'dismiss', notes[r.id] ?? ''))} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-ink">{r.reason === 'bad_cancel' ? 'Cancellation was fair' : 'Dismiss'}</button>
                      {(r.target_type === 'post' || r.target_type === 'product') && (
                        <button disabled={!!busy} onClick={() => act(r.id, () => trustApi.act(r.id, 'remove_content', notes[r.id] ?? ''))} className="rounded-full bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white">Remove {r.target_type}</button>
                      )}
                      {r.shop_id && (
                        <button disabled={!!busy} onClick={() => act(r.id, () => trustApi.act(r.id, 'suspend_shop', notes[r.id] ?? ''))} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white">Suspend shop</button>
                      )}
                      <button disabled={!!busy} onClick={() => act(r.id, () => trustApi.act(r.id, 'actioned', notes[r.id] ?? ''))} className={r.reason === 'bad_cancel' ? 'rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white' : 'rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-ink'}>{r.reason === 'bad_cancel' ? 'Uphold: count against shop' : 'Mark handled'}</button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">{r.action || r.status}{r.staff_note ? `: ${r.staff_note}` : ''} · {fmtDate(r.handled_at)}</p>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : flags.length === 0 ? (
        <Card><Empty text="No flagged shops." /></Card>
      ) : (
        <div className="space-y-3">
          {flags.map((f) => (
            <Card key={f.id} className="space-y-2 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={f.status === 'open' ? 'red' : 'slate'}>{f.status}</Badge>
                <span className="text-sm font-bold text-ink">{f.kind_label}</span>
                {f.status === 'open' && f.hold_payouts && <Badge tone="amber">Payouts held · {f.unpaid_orders} unpaid order{f.unpaid_orders === 1 ? '' : 's'}</Badge>}
                <span className="ml-auto text-xs text-slate-500">{fmtDate(f.created_at)}</span>
              </div>
              <p className="text-sm">
                <Link href={`/vendors/${f.vendor_id}`} target="_blank" className="font-semibold text-ink hover:underline">{f.vendor_name || f.vendor_id}</Link>
              </p>
              <p className="text-sm text-slate-700">{f.detail}</p>
              {f.status === 'open' ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="min-w-[12rem] flex-1">{noteBox(f.id)}</div>
                  {busy === f.id && <Loader2 size={16} className="animate-spin text-slate-400" />}
                  <button disabled={!!busy} onClick={() => act(f.id, () => trustApi.clearFlag(f.id, notes[f.id] ?? ''))} className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                    Clear flag (release payouts)
                  </button>
                  <Link href="/staff-panel/moderation" className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-ink">Suspend shop…</Link>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Cleared by {f.cleared_by_email || '-'} · {fmtDate(f.cleared_at)}{f.note ? ` · ${f.note}` : ''}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
