'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import { authService, ordersService } from '@/lib/api';
import type { Order } from '@/lib/api';
import { money } from '@/lib/order-steps';
import OrderProgress from '@/app/components/OrderProgress';
import OrderSteps from '@/app/components/OrderSteps';
import PaymentStep from './PaymentStep';
import OrderDiscounts from '@/app/components/promos/OrderDiscounts';
import AddressPicker, { type PickedAddress } from '@/app/components/location/AddressPicker';
import { mapsEnabled } from '@/lib/maps/google';

/**
 * delivery: buyer chooses delivery (address + map pin) or pickup
 * waiting:  delivery: the shop is setting the fee; pickup: the shop must agree to the pickup (payment locked)
 * confirm:  delivery: the buyer accepts the shop's delivery fee (or cancels)
 * payment:  only now does checkout open
 */
type Step = 'delivery' | 'waiting' | 'confirm' | 'payment' | 'done';

const stepFor = (status: Order['status']): Step | 'blocked' => {
  switch (status) {
    case 'awaiting_shipping_details': return 'delivery';
    case 'shipping_set':
    case 'pickup_requested': return 'waiting';
    case 'fee_quoted': return 'confirm';
    case 'awaiting_payment': return 'payment';
    default: return 'blocked';
  }
};

export default function CheckoutPage() {
  const params = useParams();
  const orderId = String(params?.orderId ?? '');
  const router = useRouter();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [step, setStep] = useState<Step>('delivery');
  const locked = order ? stepFor(order.status) === 'blocked' : false;
  const [busy, setBusy] = useState(false);

  const [shippingType, setShippingType] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const useMap = mapsEnabled();
  const [picked, setPicked] = useState<PickedAddress>({ address: '', lat: null, lng: null });
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    if (!orderId) return;
    authService.ensureUser().then((u) => {
      if (!u) {
        router.push(`/auth/signin?redirect=${encodeURIComponent(`/checkout/${orderId}`)}`);
        return;
      }
      load();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const load = useCallback(
    async (silent = false) => {
      try {
        if (!silent) setLoading(true);
        setError('');
        const data = await ordersService.getOrder(orderId);
        setOrder(data);
        if (!silent) {
          setAddress(data.shipping_address && data.shipping_address !== 'Pickup' ? data.shipping_address : '');
          if (data.shipping_type) setShippingType(data.shipping_type);
        }
        const next = stepFor(data.status);
        // The server decides the step; the buyer can never sit on a step the order has not reached.
        if (next !== 'blocked') setStep((cur) => (cur === 'done' ? cur : next));
      } catch {
        if (!silent) setError('We could not load this order.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [orderId]
  );

  // While waiting for the shop (delivery fee / pickup OK), check again every few seconds.
  useEffect(() => {
    if (step !== 'waiting') return;
    const t = setInterval(() => void load(true), 6000);
    return () => clearInterval(t);
  }, [step, load]);

  const totals = useMemo(() => {
    const total = Number(order?.grand_total) || 0;
    const deliveryFee = Number(order?.shipping_fee) || 0;
    // Discounts are already taken off grand_total; show the subtotal before them, then each discount line.
    const discounts = (order?.pricing?.lines ?? []).reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
    return { total, deliveryFee, subtotal: Math.max(0, total - deliveryFee + discounts) };
  }, [order]);

  const items = order?.items ?? [];

  const handleContinueToPayment = async () => {
    const typedAddress = useMap ? picked.address.trim() : [address.trim(), city.trim()].filter(Boolean).join(', ');
    if (shippingType === 'delivery' && (useMap ? !typedAddress : !address.trim() || !city.trim())) {
      setError('Please add your delivery address.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const withPhone = phone.trim() ? `${typedAddress} (phone: ${phone.trim()})` : typedAddress;
      await ordersService.setShipping(orderId, shippingType === 'pickup'
        ? { shipping_type: 'pickup' }
        : {
            shipping_type: 'delivery',
            shipping_address: withPhone,
            ...(useMap && picked.lat !== null && picked.lng !== null ? { shipping_lat: picked.lat, shipping_lng: picked.lng } : {}),
          });
      await load(true); // moves to 'waiting' (vendor fee pending) or 'payment' if the fee is already in
    } catch (e) {
      const err = e as { response?: { status?: number; data?: { error?: string } } };
      setError(err.response?.data?.error || 'Could not save your delivery details. Please try again.');
      if (err.response?.status === 409) await load(true);
    } finally {
      setBusy(false);
    }
  };

  // Delivery: accept the shop's fee, which opens checkout.
  const handleAcceptFee = async () => {
    setBusy(true);
    setError('');
    try {
      await ordersService.acceptFee(orderId);
      await load(true);
    } catch (e) {
      const err = e as { response?: { data?: { error?: string } } };
      setError(err.response?.data?.error || 'Could not accept the fee. Please try again.');
      await load(true);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    setError('');
    try {
      await ordersService.cancelOrder(orderId, cancelReason.trim());
      router.push(`/chats/${orderId}`);
    } catch (e) {
      const err = e as { response?: { data?: { error?: string } } };
      setError(err.response?.data?.error || 'Could not cancel the order.');
    } finally {
      setBusy(false);
    }
  };

  // PaymentStep calls this only after the webhook has moved the order out of awaiting_payment.
  const handlePaid = async () => {
    setStep('done');
    await load(true);
    window.dispatchEvent(new Event('shopam:cart-updated'));
  };

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas">
        <Loader2 className="animate-spin text-[#FA3728]" size={32} />
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <p className="text-sm text-slate-500">{error}</p>
        <Link href="/chats" className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-white">
          Back to orders
        </Link>
      </div>
    );
  }

  /* ── Order is not on a checkout step (already paid, cancelled, waiting on vendor review, ...) ── */
  if (order && locked && step !== 'done') {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-canvas px-6 text-center">
        <p className="max-w-sm text-sm font-semibold text-ink">
          {order.workflow?.blocked_reason || 'Checkout is not available for this order right now.'}
        </p>
        <OrderSteps workflow={order.workflow} className="max-w-sm" />
        <Link href={`/chats/${orderId}`} className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-white">
          Back to the order chat
        </Link>
      </div>
    );
  }

  /* ── Confirmation ── */
  if (step === 'done') {
    return (
      <div className="min-h-[100dvh] bg-canvas font-sans text-ink antialiased">
        <div className="mx-auto flex max-w-lg flex-col items-center px-4 pb-24 pt-20 text-center sm:px-6">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 size={44} strokeWidth={1.5} />
          </div>
          <h1 className="mt-5 font-bricolage text-3xl font-black tracking-tight">Order confirmed</h1>
          <p className="mt-2 text-sm text-slate-500">
            Payment received. We&apos;ll keep you updated as your order progresses.
          </p>

          <div className="mt-8 w-full rounded-2xl border border-slate-200/80 bg-white p-5">
            <OrderProgress status={order!.status} />
          </div>

          <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row">
            <Link
              href={`/chats/${orderId}`}
              className="flex-1 rounded-full bg-ink py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#FA3728]"
            >
              View order
            </Link>
            <Link
              href="/explore"
              className="flex-1 rounded-full border border-slate-200 bg-white py-3.5 text-sm font-semibold text-ink transition-colors hover:border-ink"
            >
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-canvas font-sans text-ink antialiased">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 sm:px-6">
          <button
            onClick={() => router.push(`/chats/${orderId}`)}
            aria-label="Back"
            className="flex h-9 w-9 -ml-1 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-base font-bold text-ink sm:text-lg">Checkout</h1>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6">
        {/* Steps */}
        <div className="mb-6 flex items-center justify-center gap-2 text-xs font-semibold">
          {(['delivery', 'payment'] as const).map((s, i) => {
            const active = s === 'delivery' ? step === 'delivery' || step === 'waiting' || step === 'confirm' : step === 'payment';
            const done = s === 'delivery' && step === 'payment';
            return (
              <div key={s} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-6 bg-slate-300 sm:w-10" />}
                <span className={`flex items-center gap-1.5 ${active || done ? 'text-ink' : 'text-slate-400'}`}>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                      done ? 'bg-emerald-500 text-white' : active ? 'bg-ink text-white' : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {done ? <Check size={11} strokeWidth={3} /> : i + 1}
                  </span>
                  {s === 'delivery' ? 'Delivery' : 'Payment'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Main column */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
            {error && (
              <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>
            )}

            {step === 'delivery' && (
              <div>
                <h2 className="text-lg font-bold text-ink">Delivery details</h2>
                <p className="mt-1 text-xs text-slate-500">Where should this order go?</p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  {([
                    { id: 'delivery', label: 'Delivery', icon: Truck, hint: 'To your address' },
                    { id: 'pickup', label: 'Pickup', icon: Store, hint: 'From the vendor' },
                  ] as const).map(({ id, label, icon: Icon, hint }) => {
                    const active = shippingType === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setShippingType(id)}
                        className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                          active ? 'border-ink bg-slate-900/[0.03]' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? 'bg-ink text-white' : 'bg-slate-100 text-ink'}`}>
                          <Icon size={18} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-ink">{label}</span>
                          <span className="block truncate text-[11px] text-slate-500">{hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {shippingType === 'delivery' && useMap ? (
                  <div className="mt-5 space-y-4">
                    <AddressPicker onChange={setPicked} />
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">Phone for the rider (optional)</label>
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        inputMode="tel"
                        placeholder="080…"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-ink outline-none focus:border-ink sm:text-sm"
                      />
                    </div>
                  </div>
                ) : shippingType === 'delivery' ? (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">Street address</label>
                      <textarea
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        rows={2}
                        placeholder="House number, street, area"
                        className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none focus:border-ink"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">City / State</label>
                        <input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="e.g. Port Harcourt, Rivers"
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none focus:border-ink"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">Phone (optional)</label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          inputMode="tel"
                          placeholder="080…"
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ink outline-none focus:border-ink"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                    <MapPin size={14} className="mt-0.5 shrink-0" />
                    The shop must agree to the pickup before you can pay. They share the pickup address in the order chat.
                  </p>
                )}

                <button
                  onClick={handleContinueToPayment}
                  disabled={busy}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-ink py-4 text-sm font-bold text-white transition-colors hover:bg-[#FA3728] disabled:opacity-60"
                >
                  {busy ? <Loader2 size={18} className="animate-spin" /> : shippingType === 'pickup' ? 'Ask the shop for pickup' : 'Send to the shop for a delivery fee'}
                </button>
              </div>
            )}

            {step === 'waiting' && (
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <Loader2 className="animate-spin text-[#FA3728]" size={28} />
                <h2 className="text-lg font-bold text-ink">
                  {order?.status === 'pickup_requested' ? 'Waiting for the shop to agree to your pickup' : 'Waiting for the shop\u2019s delivery fee'}
                </h2>
                <p className="max-w-sm text-xs text-slate-500">
                  {order?.status === 'pickup_requested'
                    ? 'You can pay once the shop agrees. If they can\u2019t do pickup, you\u2019ll be asked to choose delivery. This page updates by itself.'
                    : 'Your delivery details are saved. You\u2019ll accept the fee first, then pay. This page updates by itself.'}
                </p>
                <button
                  disabled
                  className="mt-2 w-full max-w-xs cursor-not-allowed rounded-full bg-slate-200 py-3 text-sm font-bold text-slate-500"
                >
                  Review &amp; Pay
                </button>
              </div>
            )}

            {step === 'confirm' && (
              <div>
                <h2 className="text-lg font-bold text-ink">Delivery fee from the shop</h2>
                <p className="mt-1 text-xs text-slate-500">Accept it to go to payment, or cancel the order. Nothing is charged yet.</p>
                <div className="mt-5 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-4">
                  <span className="text-sm font-semibold text-slate-600">Delivery fee</span>
                  <span className="text-xl font-black text-ink">{money(totals.deliveryFee)}</span>
                </div>
                {order?.shipping_address && (
                  <p className="mt-3 flex items-start gap-2 text-xs text-slate-500"><MapPin size={13} className="mt-0.5 shrink-0" /> {order.shipping_address}</p>
                )}
                <button
                  onClick={handleAcceptFee}
                  disabled={busy}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#FA3728] py-4 text-sm font-bold text-white transition-colors hover:bg-[#E31B23] disabled:opacity-60"
                >
                  {busy ? <Loader2 size={18} className="animate-spin" /> : `Accept fee · total ${money(totals.total)}`}
                </button>
                {!cancelling ? (
                  <button onClick={() => setCancelling(true)} className="mt-3 w-full py-2 text-sm font-semibold text-slate-600 hover:text-red-600">
                    Cancel the order
                  </button>
                ) : (
                  <div className="mt-3 space-y-2">
                    <textarea
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value.slice(0, 300))}
                      rows={2}
                      placeholder="Why are you cancelling? (optional)"
                      className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-base outline-none focus:border-ink sm:text-sm"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => setCancelling(false)} className="flex-1 rounded-full border border-slate-200 py-2.5 text-sm font-semibold text-ink">Keep order</button>
                      <button onClick={handleCancel} disabled={busy} className="flex-1 rounded-full bg-red-600 py-2.5 text-sm font-bold text-white disabled:opacity-60">Cancel order</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 'payment' && (
              <PaymentStep orderId={orderId} amount={totals.total} onPaid={handlePaid} />
            )}
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <h2 className="mb-4 text-sm font-bold text-ink">Order summary</h2>
              <div className="space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {item.product_details.images?.[0]?.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.product_details.images[0].image_url}
                          alt={item.product_details.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-300">
                          <ShoppingBag size={16} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink">
                        {item.product_details.title}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {money(Number(item.unit_price ?? item.product_details.price) || 0)} · qty {item.active_quantity ?? item.quantity}
                      </p>
                    </div>
                    <p className="shrink-0 text-[13px] font-bold text-ink">
                      {money(Number(item.total_price) || (Number(item.unit_price ?? item.product_details.price) || 0) * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span className="font-medium text-slate-700">{money(totals.subtotal)}</span>
                </div>
                <OrderDiscounts
                  orderId={orderId}
                  pricing={order?.pricing}
                  canEditCode={step === 'payment' || step === 'delivery' || step === 'waiting' || step === 'confirm'}
                  onChanged={() => void load(true)}
                />
                <div className="flex justify-between text-slate-500">
                  <span>Delivery fee</span>
                  <span className="font-medium text-slate-700">
                    {totals.deliveryFee ? money(totals.deliveryFee) : 'TBC'}
                  </span>
                </div>
                <div className="flex justify-between pt-1 text-base font-bold text-ink">
                  <span>Total</span>
                  <span>{money(totals.total)}</span>
                </div>
              </div>

              <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500">
                You were only charged after the vendor confirmed your order.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
