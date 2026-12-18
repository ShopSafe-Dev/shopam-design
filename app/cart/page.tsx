'use client';

import { useState, useEffect, useCallback } from 'react';
import { useLiveRefresh } from '@/lib/live/useLiveRefresh';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Trash2, Plus, Minus, ShoppingBag, Loader2, Tag, X, Sparkles } from 'lucide-react';
import { cartService } from '@/lib/api/cart';
import { ordersService, authService } from '@/lib/api';
import { Cart, SubCart } from '@/lib/api/types';
import { money } from '@/lib/order-steps';
import { promosApi, type Quote } from '@/lib/api/promos';
import AppBar from '@/app/components/ui/AppBar';
import BottomNav from '@/app/components/BottomNav';
import Modal from '@/app/components/ui/Modal';

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [placingVendor, setPlacingVendor] = useState<string | null>(null);
  const [orderError, setOrderError] = useState('');
  const router = useRouter();

  // Discounts: shop sales and ShopSafeNG promos, worked out by the server (promos/engine.py).
  const [codeInput, setCodeInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [applying, setApplying] = useState(false);
  const [placingAll, setPlacingAll] = useState(false);

  const loadQuote = useCallback(async (code: string) => {
    try {
      const q = await promosApi.quote(code);
      setQuote(q);
      return q;
    } catch {
      return null;
    }
  }, []);

  const fetchCart = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const data = await cartService.getCart();
      setCart(data);
      if (silent) setError(null);
    } catch (err) {
      if (silent) return; // keep what is on screen
      console.error('Failed to fetch cart:', err);
      setError('Could not load your cart. Please try again.');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    // Guests can add to and view their cart locally. An account is only
    // required at checkout (the guest cart is merged after sign-in).
    authService.ensureUser().then((u) => setIsGuest(!u));
    fetchCart();
  }, []);

  // Prices and stock can change while the cart is open.
  useLiveRefresh(() => fetchCart(true), { enabled: !isLoading && !placingVendor, interval: 60_000, topics: ['cart', 'product'] });

  const handleUpdateQuantity = async (itemId: string, currentQty: number, change: number) => {
    const newQty = Math.max(1, currentQty + change);
    if (newQty === currentQty) return;

    try {
      if (cart) {
        const updatedSubcarts = cart.subcarts.map((sub) => ({
          ...sub,
          items: sub.items.map((item) => (item.id === itemId ? { ...item, quantity: newQty } : item)),
        }));
        setCart({ ...cart, subcarts: updatedSubcarts });
      }

      await cartService.updateQuantity(itemId, newQty);
      fetchCart();
    } catch (err) {
      console.error('Failed to update quantity:', err);
      fetchCart();
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    try {
      if (cart) {
        const updatedSubcarts = cart.subcarts
          .map((sub) => ({ ...sub, items: sub.items.filter((item) => item.id !== itemId) }))
          .filter((sub) => sub.items.length > 0);
        setCart({ ...cart, subcarts: updatedSubcarts });
      }

      await cartService.removeFromCart(itemId);
      fetchCart();
    } catch (err) {
      console.error('Failed to remove item:', err);
      fetchCart();
    }
  };

  const [confirmClear, setConfirmClear] = useState(false);
  const handleClearCart = async () => {
    setConfirmClear(false);
    try {
      setIsLoading(true);
      await cartService.clearCart();
      await fetchCart();
    } catch (err) {
      console.error('Failed to clear cart:', err);
      setError('Failed to clear cart.');
    } finally {
      setIsLoading(false);
    }
  };

  const placeOrder = async (subcart: SubCart) => {
    if (isGuest) {
      window.location.href = '/auth/signin?redirect=/cart';
      return;
    }
    setOrderError('');
    setPlacingVendor(subcart.id);
    try {
      const orders = await ordersService.createOrder(
        { target_type: 'subcart', target_id: subcart.id, promo_code: codeToSend || undefined },
        subcart,
      );
      const order = orders[0];
      if (!order?.id) throw new Error('No order returned');
      router.push(`/chats/${order.id}`);
    } catch (err) {
      setOrderError(orderError400(err));
      setPlacingVendor(null);
    }
  };

  const hasItems = cart && cart.subcarts.length > 0;

  // Re-quote whenever the cart changes (quantities, items) or the code changes.
  const cartKey = cart ? cart.subcarts.map((s) => s.items.map((i) => `${i.id}:${i.quantity}`).join(',')).join('|') : '';
  useEffect(() => {
    if (isGuest || !cartKey) {
      setQuote(null);
      return;
    }
    const t = setTimeout(() => void loadQuote(appliedCode), 250);
    return () => clearTimeout(t);
  }, [cartKey, appliedCode, isGuest, loadQuote]);

  const applyCode = async () => {
    const code = codeInput.trim().toUpperCase();
    if (!code) return;
    setApplying(true);
    const q = await loadQuote(code);
    setApplying(false);
    if (q && !q.code_error) setAppliedCode(code);
    else setAppliedCode('');
  };

  const removeCode = () => {
    setAppliedCode('');
    setCodeInput('');
  };

  const shopQuote = (vendorId: string) => quote?.shops.find((s) => s.vendor_id === vendorId);
  const codeToSend = quote?.promo?.kind === 'code' ? appliedCode : '';

  const orderError400 = (err: unknown) => {
    const d = (err as { response?: { status?: number; data?: Record<string, unknown> } })?.response;
    if (d?.status === 400 && d.data) {
      const v = d.data.promo_code ?? d.data.error;
      const msg = Array.isArray(v) ? v[0] : v;
      if (typeof msg === 'string') return msg;
    }
    return 'Could not place this order. Please try again.';
  };

  const placeAll = async () => {
    if (!cart || isGuest) return;
    setOrderError('');
    setPlacingAll(true);
    try {
      await ordersService.createOrder({ target_type: 'cart', target_id: cart.id, promo_code: codeToSend || undefined });
      router.push('/chats');
    } catch (err) {
      setOrderError(orderError400(err));
      setPlacingAll(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas pb-28 md:pb-16">
      <AppBar
        title="Cart"
        backHref="/explore"
        action={
          hasItems ? (
            <button
              onClick={() => setConfirmClear(true)}
              className="shrink-0 text-[12px] font-bold text-slate-600 transition-colors hover:text-[#FA3728]"
            >
              Clear all
            </button>
          ) : undefined
        }
      />

      <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-6">
        {isGuest && (
          <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-amber-800">
              You&rsquo;re shopping as a guest. Sign in to check out and keep your cart across devices.
            </p>
            <Link
              href="/auth/signin?redirect=/cart"
              className="shrink-0 self-start rounded-full bg-[#FA3728] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#E31B23] sm:self-auto"
            >
              Sign in
            </Link>
          </div>
        )}

        {hasItems && !isGuest && (
          <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4">
            {appliedCode && quote?.promo?.kind === 'code' ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <Tag size={16} className="shrink-0 text-emerald-600" />
                  <p className="truncate text-sm">
                    <span className="font-bold text-ink">{quote.promo.code}</span>{' '}
                    <span className="text-slate-600">{quote.promo.label} · you save {money(Number(quote.promo.amount))}</span>
                  </p>
                </div>
                <button onClick={removeCode} aria-label="Remove promo code" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void applyCode();
                }}
              >
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Promo code"
                  className="h-10 min-w-0 flex-1 rounded-full border border-slate-200 px-4 text-sm uppercase outline-none focus:border-ink"
                />
                <button
                  type="submit"
                  disabled={applying || !codeInput.trim()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {applying && <Loader2 size={14} className="animate-spin" />} Apply
                </button>
              </form>
            )}
            {quote?.code_error && codeInput && !appliedCode && <p className="text-xs font-medium text-red-600">{quote.code_error}</p>}
            {quote?.promo?.kind === 'automatic' && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <Sparkles size={14} /> {quote.promo.name}: {quote.promo.label} applied (−{money(Number(quote.promo.amount))})
              </p>
            )}
            {quote?.nudges?.map((n) => (
              <p key={n} className="text-xs text-slate-600">{n}</p>
            ))}
          </div>
        )}

        {orderError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{orderError}</div>
        )}

        {isLoading && !cart ? (
          <div className="flex justify-center py-24">
            <Loader2 className="animate-spin text-[#FA3728]" size={30} />
          </div>
        ) : !hasItems ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <ShoppingBag size={28} />
            </span>
            <h2 className="text-lg font-bold text-ink">Your cart is empty</h2>
            <p className="text-sm text-slate-600">Add products to get started.</p>
            <Link
              href="/explore"
              className="mt-1 rounded-full bg-[#FA3728] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#E31B23]"
            >
              Start shopping
            </Link>
          </div>
        ) : (
          cart.subcarts.map((subcart, index) => {
            const subtotal = subcart.items.reduce((sum, item) => sum + parseFloat(item.total_price), 0);
            const sq = shopQuote(subcart.vendor_id);
            const saved = sq ? Number(sq.vendor_discount) + Number(sq.platform_discount) : 0;

            return (
              <motion.div
                key={subcart.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.06 }}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
              >
                {/* Vendor header */}
                <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#FA3728] to-[#E31B23] text-sm font-bold text-white">
                    {subcart.vendor_name[0]}
                  </span>
                  <h3 className="truncate text-sm font-bold text-ink">{subcart.vendor_name}</h3>
                </div>

                {/* Items */}
                <div className="divide-y divide-slate-50">
                  {subcart.items.map((item) => (
                    <div key={item.id} className="flex items-start gap-3.5 p-4">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        {(item.variant_details?.images?.[0]?.image_url ?? item.product_details?.images?.[0]?.image_url) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.variant_details?.images?.[0]?.image_url ?? item.product_details.images[0].image_url}
                            alt={item.product_details.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <ShoppingBag className="text-slate-400" size={22} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="line-clamp-2 text-sm font-semibold text-ink">{item.product_details.title}</h4>
                        {item.variant_details?.label && (
                          <p className="mt-0.5 text-xs font-medium text-slate-600">{item.variant_details.label}</p>
                        )}
                        {item.addon_details?.length > 0 && (
                          <p className="mt-0.5 text-xs text-slate-500">+ {item.addon_details.map((a) => a.title).join(', ')}</p>
                        )}
                        {(() => {
                          const qi = sq?.items.find((x) => x.item_id === item.id);
                          const off = qi ? Number(qi.discount) : 0;
                          return off > 0 ? (
                            <>
                              <p className="mt-1 text-sm">
                                <span className="font-bold text-[#FA3728]">{money(parseFloat(item.total_price) - off)}</span>{' '}
                                <span className="text-xs text-slate-500 line-through">{money(parseFloat(item.total_price))}</span>
                              </p>
                              {qi!.labels.map((l) => (
                                <p key={l} className="text-[11px] font-semibold text-emerald-700">{l}</p>
                              ))}
                            </>
                          ) : (
                            <p className="mt-1 text-sm font-bold text-[#FA3728]">{money(parseFloat(item.total_price))}</p>
                          );
                        })()}

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-0.5 rounded-full border border-slate-200 p-0.5">
                            <button
                              onClick={() => handleUpdateQuantity(item.id, item.quantity, -1)}
                              disabled={item.quantity <= 1}
                              aria-label="Decrease quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Minus size={15} />
                            </button>
                            <span className="w-7 text-center text-sm font-bold text-ink">{item.quantity}</span>
                            <button
                              onClick={() => handleUpdateQuantity(item.id, item.quantity, 1)}
                              aria-label="Increase quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
                            >
                              <Plus size={15} />
                            </button>
                          </div>

                          <button
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label="Remove item"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {sq && (sq.nudges.length > 0 || Number(sq.platform_discount) > 0) && (
                  <div className="space-y-1 border-t border-slate-100 px-4 py-2.5">
                    {Number(sq.platform_discount) > 0 && (
                      <p className="flex justify-between text-xs font-semibold text-emerald-700">
                        <span>{quote?.promo?.kind === 'code' ? `Promo ${quote.promo.code}` : quote?.promo?.name}</span>
                        <span>−{money(Number(sq.platform_discount))}</span>
                      </p>
                    )}
                    {sq.nudges.map((n) => (
                      <p key={n} className="text-xs text-slate-600">{n}</p>
                    ))}
                  </div>
                )}

                {/* Subtotal + action */}
                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-3.5">
                  <div>
                    <span className="block text-[11px] text-slate-500">Subtotal{saved > 0 ? ' after discounts' : ''}, VAT included</span>
                    <span className="text-base font-bold text-ink">{money(subtotal - saved)}</span>
                    {saved > 0 && <span className="ml-1.5 text-xs text-slate-500 line-through">{money(subtotal)}</span>}
                  </div>
                  <button
                    onClick={() => placeOrder(subcart)}
                    disabled={placingVendor === subcart.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FA3728] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#E31B23] disabled:opacity-60"
                  >
                    {placingVendor === subcart.id ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <ShoppingBag size={16} />
                    )}
                    {placingVendor === subcart.id ? 'Placing…' : isGuest ? 'Sign in to order' : 'Place order'}
                  </button>
                </div>
              </motion.div>
            );
          })
        )}

        {cart && cart.subcarts.length > 1 && !isGuest && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
            <p className="text-sm text-slate-600">
              Order from all {cart.subcarts.length} shops at once. A promo&apos;s minimum spend counts everything together.
            </p>
            <button
              onClick={placeAll}
              disabled={placingAll || !!placingVendor}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-black disabled:opacity-60"
            >
              {placingAll ? <Loader2 size={16} className="animate-spin" /> : <ShoppingBag size={16} />}
              {placingAll ? 'Placing…' : 'Order from all shops'}
            </button>
          </div>
        )}

        {error && <p className="px-1 text-center text-xs text-red-500">{error}</p>}
      </div>

      <Modal
        open={confirmClear}
        title="Clear your cart?"
        description="Every item from every shop will be removed. This cannot be undone."
        onClose={() => setConfirmClear(false)}
        footer={
          <div className="flex gap-2">
            <button onClick={() => setConfirmClear(false)} className="flex-1 rounded-full border border-slate-200 py-3 text-sm font-semibold text-ink">
              Keep items
            </button>
            <button onClick={handleClearCart} className="flex-1 rounded-full bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700">
              Clear cart
            </button>
          </div>
        }
      >
        <p className="text-sm text-slate-600">You can add items again from the product pages.</p>
      </Modal>
      <BottomNav />
    </div>
  );
}
