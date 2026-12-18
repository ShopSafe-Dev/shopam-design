'use client';

import { notifyCartUpdated } from '@/lib/api/cart';
import { useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, ShoppingBag, Zap } from 'lucide-react';
import { cartService } from '@/lib/api';
import QuickOrderModal from '@/app/components/orders/QuickOrderModal';
import { money } from '@/lib/order-steps';
import type { PostProduct } from './data';

type State = 'idle' | 'busy' | 'added' | 'error';

function ProductRow({ product, canAdd, actions }: { product: PostProduct; canAdd: boolean; actions: boolean }) {
  const [state, setState] = useState<State>('idle');
  const [quick, setQuick] = useState(false);
  const href = `/products/${product.id}`;

  const add = async () => {
    setState('busy');
    try {
      await cartService.addToCart({ product_id: product.id, quantity: 1 });
      notifyCartUpdated();
      setState('added');
    } catch {
      setState('error');
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-2.5">
      <Link href={href} className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100">
        {product.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
      </Link>
      <Link href={href} className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-ink">{product.title}</p>
        <p className="text-[13px] font-black text-ink">{money(Number(product.price) || 0)}</p>
      </Link>
      {!actions ? null : !product.inStock ? (
        <span className="shrink-0 rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-500">Sold out</span>
      ) : !canAdd ? (
        <Link href={href} className="shrink-0 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-bold text-ink transition-colors hover:border-ink">
          View
        </Link>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5">
          {state === 'added' ? (
            <Link href="/cart" aria-label="View cart" title="View cart" className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Check size={13} />
            </Link>
          ) : product.hasOptions ? null : (
            <button
              type="button"
              onClick={() => void add()}
              disabled={state === 'busy'}
              aria-label={state === 'error' ? 'Try again' : 'Add to cart'}
              title={state === 'error' ? 'Try again' : 'Add to cart'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-ink transition-colors hover:border-ink disabled:opacity-60"
            >
              {state === 'busy' ? <Loader2 size={13} className="animate-spin" /> : <ShoppingBag size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setQuick(true)}
            className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#FA3728]"
          >
            <Zap size={13} /> Quick order
          </button>
        </div>
      )}
      {quick && <QuickOrderModal productId={product.id} onClose={() => setQuick(false)} />}
    </div>
  );
}

/** Products the vendor tagged on a post. Quick order opens a small form (option, add-ons, quantity, note) and orders
 *  it in one go; the bag icon adds a plain product to the cart. */
export default function PostProducts({ products, canAdd }: { products: PostProduct[]; canAdd: boolean }) {
  // With one product the post's own Quick order button (PostCard) is the action, so the row only shows the product.
  const actions = products.length > 1;
  if (products.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Shop this post</p>
      {products.map((p) => (
        <ProductRow key={p.id} product={p} canAdd={canAdd} actions={actions} />
      ))}
    </div>
  );
}
