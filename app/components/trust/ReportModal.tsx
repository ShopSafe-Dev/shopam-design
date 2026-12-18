'use client';

import { useState } from 'react';
import { Flag, Loader2, X } from 'lucide-react';
import { REPORT_REASONS, trustApi, type ReportTarget } from '@/lib/api/trust';

const NOUN: Record<ReportTarget, string> = { post: 'post', product: 'product', shop: 'shop', user: 'person', story: 'story' };

/** "Report this …" form. Sends to Staff > Trust & safety. The reported side never sees who reported. */
export default function ReportModal({
  targetType,
  targetId,
  onClose,
}: {
  targetType: ReportTarget;
  targetId: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  const send = async () => {
    if (!reason) {
      setError('Choose a reason.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      setDone(await trustApi.report(targetType, targetId, reason, details.trim()));
    } catch (err) {
      const d = (err as { response?: { status?: number; data?: { error?: string } } })?.response;
      setError(d?.status === 401 ? 'Sign in to report.' : d?.data?.error || 'Could not send the report. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-ink">
            <Flag size={17} className="text-[#FA3728]" /> Report this {NOUN[targetType]}
          </h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        {done ? (
          <div className="space-y-4">
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{done}</p>
            <button onClick={onClose} className="h-11 w-full rounded-full bg-ink text-sm font-bold text-white">Done</button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setReason(r.value)}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${reason === r.value ? 'border-ink bg-ink text-white' : 'border-slate-200 text-ink hover:border-ink'}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="What happened? (optional)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-ink"
            />
            {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            <button
              onClick={send}
              disabled={busy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FA3728] text-sm font-bold text-white disabled:opacity-60"
            >
              {busy && <Loader2 size={16} className="animate-spin" />} Send report
            </button>
            <p className="text-center text-[11px] text-slate-500">We never tell anyone who reported them.</p>
          </div>
        )}
      </div>
    </div>
  );
}
