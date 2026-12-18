'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Minus, Plus, X, Zap } from 'lucide-react';
import { productsService } from '@/lib/api';
import type { ProductService } from '@/lib/api/types';
import { chatApi } from '@/lib/chat/api';
import { money } from '@/lib/order-steps';
import { quickOrder, quickOrderError } from '@/lib/orders/quickOrder';
import { withVat } from '@/lib/format';

/**
 * Quick order: pick the option, add-ons and quantity, add a note for the vendor, then "Place order".
 * Behind the scenes it goes into the cart and is ordered from it in one go (see lib/orders/quickOrder.ts),
 * then opens the order page. The note is posted to the order's chat.
 */
export default function QuickOrderModal({ productId, onClose }: { productId: string; onClose: () => void }) {
  const router = useRouter();
  const [product, setProduct] = useState<ProductService | null>(null);
  const [loadError, setLoadError] = useState('');
  const [variantId, setVariantId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    productsService
      .getProduct(productId)
      .then((p) => {
        if (!live) return;
        setProduct(p);
        const first = (p.variants ?? []).find((v) => v.in_stock);
        if ((p.variants ?? []).length === 1 && first) setVariantId(first.id);
      })
      .catch(() => live && setLoadError('Could not load this product.'));
    return () => {
      live = false;
    };
  }, [productId]);

  // Close on Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !placing && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, placing]);

  const variants = useMemo(() => product?.variants ?? [], [product]);
  const variant = variants.find((v) => v.id === variantId) ?? null;
  const addons = product?.addons ?? [];
  const unit = useMemo(() => {
    if (!product) return 0;
    const base = variant?.price_override != null ? Number(variant.price_override) : Number(product.price) || 0;
    // VAT added when the vendor's price excludes it, as the cart and order do.
    return (
      withVat(base, product) +
      addons
        .filter((a) => addonIds.includes(a.id))
        .reduce((s, a) => s + withVat(Number(a.price) || 0, { tax_inclusive: a.tax_inclusive, vat_rate: product.vat_rate }), 0)
    );
  }, [product, variant, addons, addonIds]);
  const image = variant?.images?.[0]?.image_url || product?.images?.[0]?.image_url || '';

  const place = async () => {
    if (!product) return;
    if (variants.length && !variant) {
      setError('Choose an option.');
      return;
    }
    if (variant && !variant.in_stock) {
      setError('That option is out of stock.');
      return;
    }
    setError('');
    setPlacing(true);
    try {
      const orderId = await quickOrder({ productId: product.id, quantity: qty, variantId: variant?.id ?? null, addonIds });
      if (note.trim()) {
        try {
          await chatApi.send({ order: orderId, content: note.trim() });
        } catch {
          /* the order exists; the note is a nice-to-have */
        }
      }
      router.push(`/chats/${orderId}`);
    } catch (err) {
      setError(quickOrderError(err));
      setPlacing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center" onClick={() => !placing && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick order"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-lg font-bold text-ink">
            <Zap size={18} className="text-[#FA3728]" /> Quick order
          </h2>
          <button onClick={onClose} disabled={placing} aria-label="Close" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        {loadError ? (
          <p className="py-8 text-center text-sm text-red-600">{loadError}</p>
        ) : !product ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-slate-400" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                {image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-ink">{product.title}</p>
                <p className="text-sm font-bold text-ink">{money(unit)}</p>
                {product.sale && <p className="text-[11px] font-semibold text-emerald-700">{product.sale.label}</p>}
              </div>
            </div>

            {variants.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-600">Option</p>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      disabled={!v.in_stock}
                      onClick={() => setVariantId(v.id)}
                      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        variantId === v.id ? 'border-ink bg-ink text-white' : 'border-slate-200 text-ink hover:border-ink'
                      }`}
                    >
                      {v.label || Object.values(v.attributes ?? {}).join(' / ')}
                      {v.price_override != null && <span className="ml-1 text-xs opacity-80">{money(Number(v.price_override))}</span>}
                      {!v.in_stock && <span className="ml-1 text-xs">(sold out)</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {addons.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-600">Add-ons</p>
                <div className="space-y-1.5">
                  {addons.map((a) => (
                    <label key={a.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={addonIds.includes(a.id)}
                          onChange={() => setAddonIds((ids) => (ids.includes(a.id) ? ids.filter((x) => x !== a.id) : [...ids, a.id]))}
                        />
                        {a.title}
                      </span>
                      <span className="font-medium text-slate-600">+{money(Number(a.price) || 0)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-600">Quantity</p>
              <div className="flex items-center rounded-full border border-slate-200 px-1 py-1">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Less" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100">
                  <Minus size={14} />
                </button>
                <span className="w-8 text-center text-sm font-bold">{qty}</span>
                <button type="button" onClick={() => setQty((q) => q + 1)} aria-label="More" className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100">
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Note for the vendor (optional)</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="e.g. colour, size, delivery time, anything they should know"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-ink"
              />
            </label>

            {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}

            <button
              type="button"
              onClick={place}
              disabled={placing}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FA3728] text-sm font-bold text-white transition-colors hover:bg-[#E31B23] disabled:opacity-60"
            >
              {placing ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
              {placing ? 'Placing order…' : `Place order · ${money(unit * qty)}`}
            </button>
            <p className="text-center text-[11px] text-slate-500">
              The vendor confirms the order and the delivery fee before you pay. Discounts show on the order.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
