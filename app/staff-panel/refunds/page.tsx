'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Copy, Mail, Phone, RotateCcw } from 'lucide-react';
import Modal from '@/app/components/ui/Modal';
import { staffRefunds, type RefundTab, type StaffRefund, type StaffRefundList } from '@/lib/api/staffRefunds';
import { useLiveRefresh } from '@/lib/live/useLiveRefresh';
import { Badge, Card, Empty, ErrorBox, PageHeader, Spinner, btn, errMsg, fmtDate, inputCls, naira } from '../ui';

const TABS: { id: RefundTab; label: string }[] = [
  { id: 'todo', label: 'To do by hand' },
  { id: 'waiting', label: 'Waiting on Monnify' },
  { id: 'done', label: 'Done' },
];

const STATUS: Record<string, { label: string; tone: 'red' | 'amber' | 'green' | 'slate' }> = {
  failed: { label: 'Automatic refund failed', tone: 'red' },
  not_started: { label: 'Not started', tone: 'amber' },
  processing: { label: 'With Monnify', tone: 'amber' },
  refunded: { label: 'Refunded', tone: 'green' },
};

function RefundCard({ r, onRetry, onMark, busy }: { r: StaffRefund; onRetry: () => void; onMark: () => void; busy: boolean }) {
  const st = STATUS[r.refund_status] ?? { label: r.refund_status, tone: 'slate' as const };
  const copy = (text: string) => void navigator.clipboard?.writeText(text).catch(() => {});
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">
            Order #{r.order_ref} · {naira(Number(r.amount) || 0)}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {r.source}
            {r.shop ? ` · ${r.shop}` : ''}
            {r.paid_at ? ` · paid ${fmtDate(r.paid_at)}` : ''}
          </p>
        </div>
        <Badge tone={st.tone}>{r.by_hand ? 'Refunded by hand' : st.label}</Badge>
      </div>

      {r.failure_reason && r.refund_status !== 'refunded' && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">Why: {r.failure_reason}</p>
      )}
      {r.cancel_reason && <p className="mt-2 text-xs text-slate-600">Cancel reason: {r.cancel_reason}</p>}
      {r.vendor_paid && r.refund_status !== 'refunded' && (
        <p className="mt-2 text-xs font-semibold text-amber-700">The vendor was already paid for this order.</p>
      )}

      <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
        <p className="font-semibold text-ink">{r.customer.name || 'Customer'}</p>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {r.customer.email && (
            <span className="inline-flex items-center gap-1">
              <Mail size={12} />
              <a href={`mailto:${r.customer.email}`} className="underline">{r.customer.email}</a>
              <button type="button" onClick={() => copy(r.customer.email)} aria-label="Copy email" className="text-slate-500 hover:text-ink">
                <Copy size={12} />
              </button>
            </span>
          )}
          {r.customer.phone && (
            <span className="inline-flex items-center gap-1">
              <Phone size={12} />
              <a href={`tel:${r.customer.phone}`} className="underline">{r.customer.phone}</a>
            </span>
          )}
        </div>
      </div>

      {r.refund_status !== 'refunded' &&
        (r.refund_account ? (
          <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
            <p className="font-semibold">Refund account on file</p>
            <p className="mt-0.5">
              {r.refund_account.account_name} · {r.refund_account.bank_name} ·{' '}
              <span className="font-mono font-bold">{r.refund_account.account_number}</span>
              <button type="button" onClick={() => copy(r.refund_account!.account_number)} aria-label="Copy account number" className="ml-1 align-middle text-emerald-700 hover:text-ink">
                <Copy size={12} />
              </button>
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-800">Updated {fmtDate(r.refund_account.updated_at)}</p>
          </div>
        ) : (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No refund account on file. Ask the customer for one through support (they can also add it in Settings).
          </p>
        ))}

      {r.refund_status === 'refunded' ? (
        <p className="mt-3 text-xs text-slate-600">
          Sent {fmtDate(r.refunded_at)} · ref {r.refund_reference.replace(/^MANUAL-/, '')}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {r.refund_status !== 'processing' && (
            <button type="button" onClick={onMark} disabled={busy} className={btn.dark}>
              Mark as refunded
            </button>
          )}
          {r.can_retry && r.refund_status !== 'processing' && (
            <button type="button" onClick={onRetry} disabled={busy} className={btn.ghost}>
              <RotateCcw size={14} /> Try Monnify again
            </button>
          )}
          {r.dispute_id && (
            <Link href={`/staff-panel/disputes/${r.dispute_id}`} className="text-xs font-semibold text-slate-600 underline">
              Open dispute
            </Link>
          )}
          {r.attempts > 0 && <span className="text-[11px] text-slate-500">Tried {r.attempts}×</span>}
        </div>
      )}
    </Card>
  );
}

export default function StaffRefundsPage() {
  const [tab, setTab] = useState<RefundTab>('todo');
  const [data, setData] = useState<StaffRefundList | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [marking, setMarking] = useState<StaffRefund | null>(null);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [markError, setMarkError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await staffRefunds.list(tab));
      setError('');
    } catch (e) {
      setError(errMsg(e, 'Could not load refunds.'));
    }
  }, [tab]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);
  useLiveRefresh(load, { enabled: !!data && !busy && !marking, interval: 60_000, push: false });

  const retry = async (r: StaffRefund) => {
    setBusy(r.payment_id);
    setNotice('');
    try {
      const res = await staffRefunds.retry(r.payment_id);
      setNotice(
        res.result === 'refunded'
          ? `Order #${r.order_ref}: refunded.`
          : res.result === 'processing'
            ? `Order #${r.order_ref}: sent to Monnify. It moves to Done when Monnify confirms.`
            : `Order #${r.order_ref}: Monnify refused it again. Refund by hand.`
      );
      await load();
    } catch (e) {
      setNotice(errMsg(e, 'Could not retry.'));
    } finally {
      setBusy('');
    }
  };

  const openMark = (r: StaffRefund) => {
    setMarking(r);
    setReference('');
    setNote('');
    setMarkError('');
  };

  const saveMark = async () => {
    if (!marking) return;
    if (!reference.trim()) {
      setMarkError('Enter the transfer reference from your bank.');
      return;
    }
    setBusy(marking.payment_id);
    try {
      await staffRefunds.markRefunded(marking.payment_id, reference.trim(), note.trim());
      setNotice(`Order #${marking.order_ref}: marked as refunded. The customer has been told.`);
      setMarking(null);
      await load();
    } catch (e) {
      setMarkError(errMsg(e, 'Could not save.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHeader
        title="Refunds"
        subtitle="Refunds are tried through Monnify first. Those that fail land here: send the money to the customer's refund account (or ask for one through support), then mark it as refunded."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = t.id === 'done' ? null : data?.counts?.[t.id];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t.id ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}
            >
              {t.label}
              {count ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      {notice && <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">{notice}</p>}
      {error && (
        <div className="mb-3">
          <ErrorBox message={error} onRetry={load} />
        </div>
      )}

      {!data && !error ? (
        <Spinner />
      ) : data && data.results.length === 0 ? (
        <Card>
          <Empty text={tab === 'todo' ? 'Nothing to refund by hand.' : tab === 'waiting' ? 'Nothing waiting on Monnify.' : 'No refunds yet.'} />
        </Card>
      ) : (
        <div className="space-y-3">
          {data?.results.map((r) => (
            <RefundCard key={r.payment_id} r={r} busy={busy === r.payment_id} onRetry={() => retry(r)} onMark={() => openMark(r)} />
          ))}
        </div>
      )}

      <Modal open={!!marking} onClose={() => setMarking(null)} title="Mark as refunded">
        {marking && (
          <div className="space-y-3">
            <p className="text-sm text-slate-700">
              Order #{marking.order_ref}: {naira(Number(marking.amount) || 0)} to {marking.customer.name || 'the customer'}.
              Only do this after the money has left your bank.
            </p>
            <div>
              <label htmlFor="refund-ref" className="text-xs font-semibold text-slate-600">
                Transfer reference
              </label>
              <input
                id="refund-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value.slice(0, 100))}
                placeholder="From your bank's transfer receipt"
                className={`${inputCls} mt-1`}
              />
            </div>
            <div>
              <label htmlFor="refund-note" className="text-xs font-semibold text-slate-600">
                Note (optional, staff only)
              </label>
              <input
                id="refund-note"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 500))}
                placeholder="e.g. Sent to GTBank account the customer gave in ticket #123"
                className={`${inputCls} mt-1`}
              />
            </div>
            {markError && <p className="text-sm font-medium text-red-600">{markError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setMarking(null)} className={btn.ghost}>
                Cancel
              </button>
              <button type="button" onClick={saveMark} disabled={!!busy} className={btn.dark}>
                {busy ? 'Saving…' : 'Mark as refunded'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
