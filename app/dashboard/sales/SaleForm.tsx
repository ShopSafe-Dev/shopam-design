'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { categoriesService, productsService } from '@/lib/api';
import type { ProductService } from '@/lib/api/types';
import { promoError, vendorSalesApi, type SaleKind, type SaleScope, type VendorSale, type VendorSaleInput } from '@/lib/api/promos';
import { flattenCategories, fromLocalInput, toLocalInput } from '@/lib/promos/form';

const input = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-ink';
const label = 'mb-1 block text-xs font-semibold text-slate-600';

function blank(): VendorSaleInput {
  return {
    name: '', kind: 'percent', value: '10', scope: 'all', products: [], categories: [], buy_quantity: 1, get_quantity: 1,
    get_product: null, min_spend: '0', min_items: 0, starts_at: new Date().toISOString(), ends_at: null, is_active: true,
  };
}

export default function SaleForm({ sale, onClose, onSaved }: { sale: VendorSale | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<VendorSaleInput>(() =>
    sale
      ? {
          name: sale.name, kind: sale.kind, value: String(Number(sale.value)), scope: sale.scope, products: sale.products,
          categories: sale.categories, buy_quantity: sale.buy_quantity, get_quantity: sale.get_quantity,
          get_product: sale.get_product, min_spend: String(Number(sale.min_spend)), min_items: sale.min_items,
          starts_at: sale.starts_at, ends_at: sale.ends_at, is_active: sale.is_active,
        }
      : blank(),
  );
  const [products, setProducts] = useState<ProductService[]>([]);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sameProduct, setSameProduct] = useState(!sale?.get_product);

  useEffect(() => {
    productsService.getMyProducts().then(setProducts).catch(() => setProducts([]));
    categoriesService.getCategories().then((t) => setCats(flattenCategories(t))).catch(() => setCats([]));
  }, []);

  const set = <K extends keyof VendorSaleInput>(k: K, v: VendorSaleInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (k: 'products' | 'categories', id: string) =>
    setF((p) => ({ ...p, [k]: p[k].includes(id) ? p[k].filter((x) => x !== id) : [...p[k], id] }));

  const shown = useMemo(
    () => products.filter((p) => !search || p.title.toLowerCase().includes(search.toLowerCase())).slice(0, 60),
    [products, search],
  );

  const save = async () => {
    setSaving(true);
    setError('');
    const body: VendorSaleInput = { ...f, get_product: f.kind === 'bogo' && !sameProduct ? f.get_product : null };
    try {
      if (sale) await vendorSalesApi.update(sale.id, body);
      else await vendorSalesApi.create(body);
      onSaved();
    } catch (err) {
      setError(promoError(err, 'Could not save this sale.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">{sale ? 'Edit sale' : 'New sale'}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className={label}>Name (customers see it)</span>
            <input className={input} value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Weekend sale" />
          </label>

          <div>
            <span className={label}>Type</span>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['percent', '% off'],
                ['fixed', '₦ off each'],
                ['bogo', 'Buy X get Y'],
              ] as [SaleKind, string][]).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setF((p) => ({ ...p, kind: k, value: k === 'bogo' ? '100' : k === 'percent' ? '10' : p.value }))}
                  className={`rounded-xl border px-2 py-2 text-sm font-semibold ${f.kind === k ? 'border-ink bg-ink text-white' : 'border-slate-200 text-slate-600'}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          {f.kind !== 'bogo' ? (
            <label className="block">
              <span className={label}>{f.kind === 'percent' ? 'Percentage off (1 to 90)' : 'Naira off each item'}</span>
              <input className={input} type="number" min={1} value={f.value} onChange={(e) => set('value', e.target.value)} />
            </label>
          ) : (
            <div className="space-y-3 rounded-2xl bg-slate-50 p-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={label}>Customer buys</span>
                  <input className={input} type="number" min={1} value={f.buy_quantity} onChange={(e) => set('buy_quantity', Number(e.target.value) || 1)} />
                </label>
                <label className="block">
                  <span className={label}>And gets</span>
                  <input className={input} type="number" min={1} value={f.get_quantity} onChange={(e) => set('get_quantity', Number(e.target.value) || 1)} />
                </label>
              </div>
              <div className="flex gap-2 text-sm">
                <button type="button" onClick={() => setSameProduct(true)} className={`rounded-full px-3 py-1.5 font-semibold ${sameProduct ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
                  More of the same product
                </button>
                <button type="button" onClick={() => setSameProduct(false)} className={`rounded-full px-3 py-1.5 font-semibold ${!sameProduct ? 'bg-ink text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
                  A different product
                </button>
              </div>
              {!sameProduct && (
                <select className={input} value={f.get_product ?? ''} onChange={(e) => set('get_product', e.target.value || null)}>
                  <option value="">Choose the product they get</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              )}
              <label className="block">
                <span className={label}>Discount on what they get (100 = free)</span>
                <input className={input} type="number" min={1} max={100} value={f.value} onChange={(e) => set('value', e.target.value)} />
              </label>
            </div>
          )}

          <div>
            <span className={label}>{f.kind === 'bogo' ? 'Products they must buy' : 'Applies to'}</span>
            <select className={input} value={f.scope} onChange={(e) => set('scope', e.target.value as SaleScope)}>
              <option value="all">All my products</option>
              <option value="products">Selected products</option>
              <option value="categories">Selected categories</option>
            </select>
            {f.scope === 'products' && (
              <div className="mt-2 rounded-xl border border-slate-200 p-2">
                <input className={`${input} mb-2 h-9`} placeholder="Search my products" value={search} onChange={(e) => setSearch(e.target.value)} />
                <div className="max-h-48 space-y-1 overflow-y-auto">
                  {shown.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50">
                      <input type="checkbox" checked={f.products.includes(p.id)} onChange={() => toggle('products', p.id)} />
                      <span className="truncate">{p.title}</span>
                    </label>
                  ))}
                  {shown.length === 0 && <p className="px-2 py-1 text-xs text-slate-500">No products found.</p>}
                </div>
                <p className="mt-1 px-1 text-[11px] text-slate-500">{f.products.length} chosen</p>
              </div>
            )}
            {f.scope === 'categories' && (
              <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
                {cats.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50">
                    <input type="checkbox" checked={f.categories.includes(c.id)} onChange={() => toggle('categories', c.id)} />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={label}>Minimum spend in my shop (₦)</span>
              <input className={input} type="number" min={0} value={f.min_spend} onChange={(e) => set('min_spend', e.target.value || '0')} />
            </label>
            <label className="block">
              <span className={label}>Minimum items</span>
              <input className={input} type="number" min={0} value={f.min_items} onChange={(e) => set('min_items', Number(e.target.value) || 0)} />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={label}>Starts</span>
              <input className={input} type="datetime-local" value={toLocalInput(f.starts_at)} onChange={(e) => set('starts_at', fromLocalInput(e.target.value) ?? new Date().toISOString())} />
            </label>
            <label className="block">
              <span className={label}>Ends (optional)</span>
              <input className={input} type="datetime-local" value={toLocalInput(f.ends_at)} onChange={(e) => set('ends_at', fromLocalInput(e.target.value))} />
            </label>
          </div>

          <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            You fund your sales: the item sells for less, and ShopSafeNG&apos;s fee is worked out on the lower price.
            Orders placed during the sale keep it, even after it ends.
          </p>

          {error && <p className="text-sm font-medium text-red-600">{error}</p>}

          <button
            onClick={save}
            disabled={saving || !f.name.trim()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FA3728] text-sm font-bold text-white disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" />} {sale ? 'Save changes' : 'Create sale'}
          </button>
        </div>
      </div>
    </div>
  );
}
