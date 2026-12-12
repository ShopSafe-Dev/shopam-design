'use client';

import { useState } from 'react';
import { Loader2, Tag, X } from 'lucide-react';
import type { OrderPricing } from '@/lib/api/types';
import { promosApi, promoError } from '@/lib/api/promos';
import { money } from '@/lib/order-steps';

/**
 * Discount lines of an order (shop sales and a ShopSafeNG promo), plus, for the buyer before paying, a box to add
 * or remove a promo code. viewer="vendor" explains who pays for each line.
 */
export default function OrderDiscounts({
  orderId,
  pricing,
  viewer = 'customer',
  canEditCode = false,
  onChanged,
}: {
  orderId: string;
  pricing: OrderPricing | null | undefined;
  viewer?: 'customer' | 'vendor';
  canEditCode?: boolean;
  onChanged?: () => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError('');
    try {
      await promosApi.addOrderCode(orderId, code.trim().toUpperCase());
      setCode('');
      onChanged?.();
    } catch (err) {
      setError(promoError(err, 'Could not apply this code.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await promosApi.removeOrderCode(orderId);
      onChanged?.();
    } catch (err) {
      setError(promoError(err, 'Could not remove the code.'));
    } finally {
      setBusy(false);
    }
  };

  const lines = pricing?.lines ?? [];
  const hasPlatform = lines.some((l) => l.funded_by === 'platform');

  return (
    <div className="space-y-1.5">
      {lines.map((l, i) => (
        <div key={`${l.label}-${i}`} className="flex justify-between gap-3 text-sm text-emerald-700">
          <span className="min-w-0">
            <span className="block truncate">{l.title ? `${l.title}: ` : ''}{l.label}</span>
            {viewer === 'vendor' && (
              <span className="block text-[11px] text-slate-500">
                {l.funded_by === 'platform' ? 'Paid by ShopSafeNG. Your payout does not change.' : 'Your sale. It lowers this order’s value.'}
              </span>
            )}
          </span>
          <span className="shrink-0 font-medium">−{money(Number(l.amount))}</span>
        </div>
      ))}
      {pricing?.note && <p className="text-[11px] text-amber-700">{pricing.note}</p>}

      {canEditCode && !pricing?.locked && (
        hasPlatform && pricing?.promo_code ? (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600"
          >
            {busy ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />} Remove code {pricing.promo_code}
          </button>
        ) : (
          <form
            className="flex gap-2 pt-1"
            onSubmit={(e) => {
              e.preventDefault();
              void apply();
            }}
          >
            <div className="relative min-w-0 flex-1">
              <Tag size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Promo code"
                className="h-9 w-full rounded-full border border-slate-200 pl-8 pr-3 text-sm uppercase outline-none focus:border-ink"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {busy && <Loader2 size={12} className="animate-spin" />} Apply
            </button>
          </form>
        )
      )}
      {error && <p className="text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
