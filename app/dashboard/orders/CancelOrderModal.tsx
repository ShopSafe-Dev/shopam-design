'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';

const FALLBACK = [
  { code: 'out_of_stock', label: 'Out of stock' },
  { code: 'cannot_deliver', label: "Can't deliver to this area" },
  { code: 'listing_error', label: 'Price or listing error' },
  { code: 'other', label: 'Other' },
];

/** Shop cancels an order: pick a reason (from the server), optional note (required for "Other"). */
export default function CancelOrderModal({
  paid,
  reasons,
  onClose,
  onConfirm,
}: {
  paid: boolean;
  reasons?: { code: string; label: string }[];
  onClose: () => void;
  onConfirm: (code: string, note: string) => void;
}) {
  const list = reasons && reasons.length ? reasons : FALLBACK;
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const needsNote = code === 'other';
  const ready = !!code && (!needsNote || note.trim().length >= 3);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 sm:items-center sm:px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="w-full rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Cancel order"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Cancel order</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        {paid ? (
          <p className="mb-4 flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            The buyer has paid. The order is cancelled straight away and the buyer gets a full refund. Cancelling paid
            orders counts against your shop, and the buyer can report it to ShopSafeNG.
          </p>
        ) : (
          <p className="mb-4 text-xs text-slate-600">The buyer has not paid. The order is cancelled straight away and the buyer is told why.</p>
        )}

        <div className="space-y-1.5" role="radiogroup" aria-label="Reason">
          {list.map((r) => {
            const active = code === r.code;
            return (
              <button
                key={r.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setCode(r.code)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition-colors ${
                  active ? 'bg-slate-900/[0.04] text-ink' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {r.label}
                <span className={`flex h-5 w-5 items-center justify-center rounded-full border ${active ? 'border-ink bg-ink' : 'border-slate-300'}`}>
                  {active && <Check size={12} className="text-white" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>

        <label htmlFor="cancel-note" className="mt-3 block text-xs font-semibold text-slate-600">
          {needsNote ? 'Tell the buyer what happened' : 'Note for the buyer (optional)'}
        </label>
        <textarea
          id="cancel-note"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 280))}
          rows={2}
          className="mt-1 w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-base text-ink outline-none focus:border-ink sm:text-sm"
        />

        <button
          type="button"
          onClick={() => {
            if (!ready) return;
            setBusy(true);
            onConfirm(code, note.trim());
          }}
          disabled={!ready || busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-red-600 py-3.5 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          {paid ? 'Cancel and refund the buyer' : 'Cancel order'}
        </button>
      </motion.div>
    </motion.div>
  );
}
