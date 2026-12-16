'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Minus, Plus, X } from 'lucide-react';
import { money } from '@/lib/order-steps';
import type { UIOrder } from './order-transform';

export interface ModifyChanges {
  /** Lower quantities only (0 = you can't supply that line). The buyer must accept them. */
  modifications: { item_id: string; proposed_quantity: number }[];
  note?: string;
}

export default function ModifyOrderModal({
  order,
  onClose,
  onSave,
}: {
  order: UIOrder;
  onClose: () => void;
  onSave: (changes: ModifyChanges) => void;
}) {
  // Stock was reserved for what the buyer asked, so you can offer the same or fewer, never more.
  // Prices and the delivery fee are not changed here: prices are fixed when the order is placed,
  // and the delivery fee is set on the next step.
  const [items, setItems] = useState(
    order.items.map((i) => ({ id: i.id ?? '', name: i.name, max: i.quantity, quantity: i.quantity, unitPrice: i.unitPrice }))
  );
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const total = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const changed = items.filter((i) => i.quantity !== i.max);
  const allZero = items.every((i) => i.quantity === 0);

  const updateQty = (idx: number, delta: number) =>
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantity: Math.min(it.max, Math.max(0, it.quantity + delta)) } : it))
    );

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
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-bold text-ink">Modify order</h2>
            <p className="text-xs text-slate-600">Lower a quantity if you don&apos;t have enough. The buyer must accept.</p>
          </div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <div className="flex items-center rounded-full border border-slate-200 px-1.5 py-1">
                  <button onClick={() => updateQty(idx, -1)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
                    <Minus size={15} />
                  </button>
                  <span className="w-8 text-center text-sm font-bold text-ink">{item.quantity}</span>
                  <button onClick={() => updateQty(idx, 1)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
                    <Plus size={15} />
                  </button>
                </div>
                <span className="text-xs text-slate-600">
                  of {item.max} ordered{item.quantity === 0 ? ' (removed)' : ''}
                </span>
              </div>
            </div>
          ))}

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Add a note for the buyer (optional)"
            className="w-full resize-none rounded-2xl border border-slate-200 px-4 py-3 text-sm text-ink outline-none focus:border-ink"
          />

          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm font-bold text-ink">
            <span>Items total (before delivery)</span>
            <span>{money(total)}</span>
          </div>
        </div>

        <div className="sticky bottom-0 border-t border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
          <button
            onClick={() => {
              setBusy(true);
              onSave({
                modifications: changed.map((i) => ({ item_id: i.id, proposed_quantity: i.quantity })),
                note: note.trim() || undefined,
              });
            }}
            disabled={busy || changed.length === 0 || allZero}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FA3728] py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#E31B23] disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            Send changes to buyer
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
