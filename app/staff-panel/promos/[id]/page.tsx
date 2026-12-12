'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Trash2, X } from 'lucide-react';
import { categoriesService } from '@/lib/api';
import { promoError, staffPromosApi, type PlatformPromo, type PlatformPromoInput } from '@/lib/api/promos';
import { flattenCategories, fromLocalInput, toLocalInput } from '@/lib/promos/form';
import { Card, ErrorBox, Spinner, btn, inputCls } from '../../ui';

function blank(): PlatformPromoInput {
  return {
    name: '', kind: 'code', code: '', discount_type: 'percent', value: '10', max_discount: null, scope: 'all',
    categories: [], products: [], vendors: [], min_spend: '0', min_items: 0, max_items: null, first_order_only: false,
    max_uses: null, max_uses_per_user: 1, starts_at: new Date().toISOString(), ends_at: null, is_active: true,
  };
}

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <span className="mb-1 block text-xs font-semibold text-slate-600">
      {children}
      {hint && <span className="ml-1 font-normal text-slate-400">{hint}</span>}
    </span>
  );
}

/** Search-and-pick for products or shops; keeps id -> label for chips. */
function Picker({
  type, ids, names, onChange,
}: {
  type: 'product' | 'vendor';
  ids: string[];
  names: Record<string, string>;
  onChange: (ids: string[], names: Record<string, string>) => void;
}) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) {
      setFound([]);
      return;
    }
    const t = setTimeout(() => staffPromosApi.lookup(type, q.trim()).then(setFound).catch(() => setFound([])), 250);
    return () => clearTimeout(t);
  }, [q, type]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {ids.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs">
            {names[id] || id.slice(0, 8)}
            <button type="button" onClick={() => onChange(ids.filter((x) => x !== id), names)} aria-label="Remove"><X size={12} /></button>
          </span>
        ))}
      </div>
      <input className={inputCls} placeholder={type === 'product' ? 'Search products' : 'Search shops'} value={q} onChange={(e) => setQ(e.target.value)} />
      {found.length > 0 && (
        <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200">
          {found.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                if (!ids.includes(r.id)) onChange([...ids, r.id], { ...names, [r.id]: r.label });
                setQ('');
              }}
              className="block w-full truncate px-3 py-2 text-left text-sm hover:bg-slate-50"
            >
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function StaffPromoEditor() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === 'new';
  const router = useRouter();
  const [promo, setPromo] = useState<PlatformPromo | null>(null);
  const [f, setF] = useState<PlatformPromoInput>(blank);
  const [names, setNames] = useState<Record<string, string>>({});
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    categoriesService.getCategories().then((t) => setCats(flattenCategories(t))).catch(() => setCats([]));
    if (isNew) return;
    staffPromosApi
      .get(id)
      .then((p) => {
        setPromo(p);
        setF({
          name: p.name, kind: p.kind, code: p.code, discount_type: p.discount_type, value: String(Number(p.value)),
          max_discount: p.max_discount, scope: p.scope, categories: p.categories, products: p.products, vendors: p.vendors,
          min_spend: String(Number(p.min_spend)), min_items: p.min_items, max_items: p.max_items,
          first_order_only: p.first_order_only, max_uses: p.max_uses, max_uses_per_user: p.max_uses_per_user,
          starts_at: p.starts_at, ends_at: p.ends_at, is_active: p.is_active,
        });
        setNames({ ...(p.product_titles ?? {}), ...(p.vendor_names ?? {}) });
      })
      .catch(() => setLoadError('Could not load this promotion.'))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const set = <K extends keyof PlatformPromoInput>(k: K, v: PlatformPromoInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const used = (promo?.uses ?? 0) > 0;

  const preview = useMemo(() => {
    const v = Number(f.value) || 0;
    const what = f.discount_type === 'percent' ? `${v}% off` : `₦${v.toLocaleString()} off`;
    const cap = f.discount_type === 'percent' && f.max_discount ? ` (up to ₦${Number(f.max_discount).toLocaleString()})` : '';
    const cond = [
      Number(f.min_spend) > 0 ? `spend ₦${Number(f.min_spend).toLocaleString()}+` : '',
      f.min_items > 0 ? `${f.min_items}+ items` : '',
      f.max_items ? `at most ${f.max_items} items` : '',
      f.first_order_only ? 'first purchase only' : '',
    ].filter(Boolean);
    return `${what}${cap}${cond.length ? ` when: ${cond.join(', ')}` : ''}`;
  }, [f]);

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const body = { ...f, code: f.kind === 'code' ? (f.code || '').toUpperCase() : null };
      if (isNew) {
        const created = await staffPromosApi.create(body);
        router.replace(`/staff-panel/promos/${created.id}`);
      } else {
        setPromo({ ...(promo as PlatformPromo), ...(await staffPromosApi.update(id, body)) });
        setNotice('Saved.');
      }
    } catch (err) {
      setError(promoError(err, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await staffPromosApi.remove(id);
      router.push('/staff-panel/promos');
    } catch (err) {
      setError(promoError(err, 'Could not delete.'));
      setSaving(false);
    }
  };

  if (loadError) return <ErrorBox message={loadError} />;
  if (loading) return <Spinner />;

  return (
    <>
      <Link href="/staff-panel/promos" className="mb-3 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-ink">
        <ArrowLeft size={15} /> Promotions
      </Link>
      <h1 className="mb-1 text-xl font-bold text-ink">{isNew ? 'New promotion' : f.name}</h1>
      {!isNew && (
        <p className="mb-4 text-sm text-slate-600">
          {(promo?.uses ?? 0).toLocaleString()} paid checkouts · cost ShopSafeNG ₦{Number(promo?.cost ?? 0).toLocaleString()}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="space-y-4 p-4">
          <label className="block">
            <Label hint="(customers see it)">Name</Label>
            <input className={inputCls} value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Welcome discount" />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <Label>How customers get it</Label>
              <select className={inputCls} value={f.kind} disabled={used} onChange={(e) => set('kind', e.target.value as PlatformPromoInput['kind'])}>
                <option value="code">They type a promo code</option>
                <option value="automatic">Automatic (no code)</option>
              </select>
            </label>
            {f.kind === 'code' && (
              <label className="block">
                <Label>Code</Label>
                <input className={`${inputCls} uppercase`} value={f.code ?? ''} disabled={used} onChange={(e) => set('code', e.target.value.toUpperCase())} maxLength={30} placeholder="WELCOME10" />
              </label>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <Label>Discount</Label>
              <select className={inputCls} value={f.discount_type} onChange={(e) => set('discount_type', e.target.value as PlatformPromoInput['discount_type'])}>
                <option value="percent">% off</option>
                <option value="fixed">₦ off</option>
              </select>
            </label>
            <label className="block">
              <Label>{f.discount_type === 'percent' ? 'Percent' : 'Naira'}</Label>
              <input className={inputCls} type="number" min={1} value={f.value} onChange={(e) => set('value', e.target.value)} />
            </label>
            {f.discount_type === 'percent' && (
              <label className="block">
                <Label hint="(optional)">Max ₦ off</Label>
                <input className={inputCls} type="number" min={1} value={f.max_discount ?? ''} onChange={(e) => set('max_discount', e.target.value || null)} />
              </label>
            )}
          </div>

          <div>
            <Label>On which items</Label>
            <select className={inputCls} value={f.scope} onChange={(e) => set('scope', e.target.value as PlatformPromoInput['scope'])}>
              <option value="all">Everything</option>
              <option value="categories">Categories (e.g. all books)</option>
              <option value="products">Specific products</option>
              <option value="vendors">Specific shops</option>
            </select>
            {f.scope === 'categories' && (
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
                {cats.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={f.categories.includes(c.id)}
                      onChange={() => set('categories', f.categories.includes(c.id) ? f.categories.filter((x) => x !== c.id) : [...f.categories, c.id])}
                    />
                    <span className="truncate">{c.name}</span>
                  </label>
                ))}
                <p className="px-2 text-[11px] text-slate-500">A category includes everything under it.</p>
              </div>
            )}
            {f.scope === 'products' && (
              <div className="mt-2">
                <Picker type="product" ids={f.products} names={names} onChange={(ids, n) => { set('products', ids); setNames(n); }} />
              </div>
            )}
            {f.scope === 'vendors' && (
              <div className="mt-2">
                <Picker type="vendor" ids={f.vendors} names={names} onChange={(ids, n) => { set('vendors', ids); setNames(n); }} />
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <Label hint="(whole checkout)">Min spend ₦</Label>
              <input className={inputCls} type="number" min={0} value={f.min_spend} onChange={(e) => set('min_spend', e.target.value || '0')} />
            </label>
            <label className="block">
              <Label>Min items</Label>
              <input className={inputCls} type="number" min={0} value={f.min_items} onChange={(e) => set('min_items', Number(e.target.value) || 0)} />
            </label>
            <label className="block">
              <Label hint="(optional)">Max items</Label>
              <input className={inputCls} type="number" min={1} value={f.max_items ?? ''} onChange={(e) => set('max_items', e.target.value ? Number(e.target.value) : null)} />
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.first_order_only} onChange={(e) => set('first_order_only', e.target.checked)} />
            First purchase only (customer has never paid for an order)
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <Label hint="(paid checkouts, empty = unlimited)">Total uses</Label>
              <input className={inputCls} type="number" min={1} value={f.max_uses ?? ''} onChange={(e) => set('max_uses', e.target.value ? Number(e.target.value) : null)} />
            </label>
            <label className="block">
              <Label hint="(empty = unlimited)">Uses per customer</Label>
              <input className={inputCls} type="number" min={1} value={f.max_uses_per_user ?? ''} onChange={(e) => set('max_uses_per_user', e.target.value ? Number(e.target.value) : null)} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <Label>Starts</Label>
              <input className={inputCls} type="datetime-local" value={toLocalInput(f.starts_at)} onChange={(e) => set('starts_at', fromLocalInput(e.target.value) ?? new Date().toISOString())} />
            </label>
            <label className="block">
              <Label hint="(optional)">Ends</Label>
              <input className={inputCls} type="datetime-local" value={toLocalInput(f.ends_at)} onChange={(e) => set('ends_at', fromLocalInput(e.target.value))} />
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.is_active} onChange={(e) => set('is_active', e.target.checked)} />
            Switched on
          </label>

          {error && <ErrorBox message={error} />}
          {notice && <p className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">{notice}</p>}

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button onClick={save} disabled={saving || !f.name.trim()} className={btn.primary}>
              {saving && <Loader2 size={15} className="animate-spin" />} {isNew ? 'Create' : 'Save'}
            </button>
            {!isNew && !used && (
              <button onClick={remove} disabled={saving} className={btn.ghost}>
                <Trash2 size={15} /> Delete
              </button>
            )}
          </div>
        </Card>

        <Card className="space-y-3 p-4 text-sm lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-semibold text-slate-500">Customers get</p>
          <p className="font-semibold text-ink">{preview}</p>
          <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-600">
            <li>ShopSafeNG pays for it. Vendor payouts never change.</li>
            <li>Per order it is capped at ShopSafeNG&apos;s fee on that order, so a big discount on a small order is cut down.</li>
            <li>Only one ShopSafeNG discount per checkout: a typed code wins, otherwise the best automatic one. Shop sales still apply.</li>
            <li>Minimum spend and item counts count the whole checkout, after shop sales.</li>
            <li>The conditions are checked again right before payment, in case the vendor changed the order.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
