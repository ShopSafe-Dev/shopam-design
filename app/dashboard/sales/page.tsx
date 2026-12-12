'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Pencil, Plus, Square, Tag, Trash2 } from 'lucide-react';
import { promoError, vendorSalesApi, type VendorSale } from '@/lib/api/promos';
import { STATE_TONE, fmtWhen } from '@/lib/promos/form';
import SaleForm from './SaleForm';

/** The vendor's own sales: % off, ₦ off, buy X get Y, scheduled or open-ended. */
export default function VendorSalesPage() {
  const [sales, setSales] = useState<VendorSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<VendorSale | null | 'new'>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      setSales(await vendorSalesApi.list());
      setError('');
    } catch (err) {
      setError(promoError(err, 'Could not load your sales.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(promoError(err));
    } finally {
      setBusy('');
    }
  };

  const scopeText = (s: VendorSale) =>
    s.scope === 'all'
      ? 'All products'
      : s.scope === 'products'
        ? `${s.products.length} product${s.products.length === 1 ? '' : 's'}${s.product_titles.length ? `: ${s.product_titles.slice(0, 3).join(', ')}` : ''}`
        : `${s.categories.length} categor${s.categories.length === 1 ? 'y' : 'ies'}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">Sales &amp; offers</h1>
          <p className="text-sm text-slate-500">Discounts on your products. Customers see them on your products and in their cart.</p>
        </div>
        <button
          onClick={() => setEditing('new')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FA3728] px-4 py-2.5 text-sm font-bold text-white"
        >
          <Plus size={16} /> New sale
        </button>
      </div>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-400" /></div>
      ) : sales.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
          <Tag className="mx-auto text-slate-300" />
          <p className="mt-2 font-semibold text-ink">No sales yet</p>
          <p className="text-sm text-slate-500">Try 10% off everything this weekend, or buy 2 get 1 free.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sales.map((s) => (
            <div key={s.id} className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-bold text-ink">{s.name}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATE_TONE[s.state]}`}>{s.state}</span>
                  </div>
                  <p className="text-sm font-semibold text-emerald-700">{s.label}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {scopeText(s)}
                    {Number(s.min_spend) > 0 ? ` · min spend ₦${Number(s.min_spend).toLocaleString()}` : ''}
                    {s.min_items > 0 ? ` · min ${s.min_items} items` : ''}
                  </p>
                  <p className="text-xs text-slate-500">
                    {fmtWhen(s.starts_at)} {s.ends_at ? `to ${fmtWhen(s.ends_at)}` : '· no end date'}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {busy === s.id && <Loader2 size={16} className="m-2 animate-spin text-slate-400" />}
                  {s.state !== 'ended' && (
                    <button onClick={() => setEditing(s)} aria-label="Edit" className="rounded-full p-2 text-slate-500 hover:bg-slate-100">
                      <Pencil size={16} />
                    </button>
                  )}
                  {(s.state === 'live' || s.state === 'scheduled') && (
                    <button onClick={() => act(s.id, () => vendorSalesApi.end(s.id))} aria-label="End now" title="End now" className="rounded-full p-2 text-slate-500 hover:bg-slate-100">
                      <Square size={16} />
                    </button>
                  )}
                  <button onClick={() => act(s.id, () => vendorSalesApi.remove(s.id))} aria-label="Delete" className="rounded-full p-2 text-slate-500 hover:bg-red-50 hover:text-red-600">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <SaleForm
          sale={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
