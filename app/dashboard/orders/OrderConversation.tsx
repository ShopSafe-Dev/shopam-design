'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, X, Truck, CheckCircle2, ShoppingBag } from 'lucide-react';
import { money, SUGGESTED_SHIPPING_FEE } from '@/lib/order-steps';
import { dateTimeLabel, dayLabel, timeLabel } from '@/app/components/chat/time';
import type { UIOrder, ConversationMessage } from './order-transform';
import OrderDiscounts from '@/app/components/promos/OrderDiscounts';

interface OrderConversationProps {
  order: UIOrder;
  convError: string;
  onConvErrorChange: (value: string) => void;
  onBack: () => void;
  onStartDelivery: (orderId: string) => void;
  onConfirmHandover: (orderId: string, code: string) => void;
  onAccept: (orderId: string) => void;
  onPickupDecision: (orderId: string, action: 'agree' | 'decline', note: string) => void;
  onReject: (orderId: string) => void;
  onSetShippingFee: (orderId: string, fee: number) => void;
  /** Cancel after accepting: unpaid = cancelled at once; paid (not shipped) = the buyer is asked. */
  onCancel: (orderId: string) => void;
  /** Success message from the last action (e.g. "Request sent ..."). */
  notice?: string;
  onNoticeChange?: (value: string) => void;
}

/** Statuses where the shop may still cancel (after accepting, before shipping). */
const VENDOR_CANCEL = ['pending_customer_approval', 'awaiting_shipping_details', 'shipping_set', 'pickup_requested', 'fee_quoted', 'awaiting_payment', 'paid'];


function EventChip({ tone, label }: { tone: 'emerald' | 'blue' | 'gray' | 'amber'; label: string }) {
  const styles = {
    emerald: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-blue-50 text-blue-700',
    gray: 'bg-slate-100 text-slate-600',
    amber: 'bg-amber-50 text-amber-700',
  }[tone];
  return (
    <div className="flex justify-center">
      <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${styles}`}>{label}</span>
    </div>
  );
}

/** Places a step like a chat message: the buyer's on the left (with their avatar), this shop's on the right. */
function Row({
  msg,
  avatar,
  avatarColor,
  children,
}: {
  msg: ConversationMessage;
  avatar: string;
  avatarColor: string;
  children: React.ReactNode;
}) {
  const side = msg.side ?? 'system';
  const align = side === 'buyer' ? 'justify-start' : side === 'shop' ? 'justify-end' : 'justify-center';
  return (
    <div className={`flex items-end gap-2 ${align}`}>
      {side === 'buyer' && (
        <div className={`mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${avatarColor} text-[11px] font-bold text-white`} aria-hidden="true">
          {avatar}
        </div>
      )}
      <div className={`w-full ${side === 'system' ? 'max-w-sm' : 'max-w-[85%] sm:max-w-md'}`}>{children}</div>
    </div>
  );
}

function ItemRows({ items }: { items: ConversationMessage['items'] }) {
  return (
    <div className="space-y-3">
      {items?.map((item, idx) => (
        <div key={idx} className="flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-300">
                <ShoppingBag size={16} />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">{item.name}</p>
            <p className="text-[11px] text-slate-500">
              {money(item.unitPrice)} × {item.quantity}
            </p>
          </div>
          <p className="shrink-0 text-[13px] font-bold text-ink">{money(item.unitPrice * item.quantity)}</p>
        </div>
      ))}
    </div>
  );
}

export default function OrderConversation({
  order,
  convError,
  onConvErrorChange,
  onBack,
  onStartDelivery,
  onConfirmHandover,
  onAccept,
  onPickupDecision,
  onReject,
  onSetShippingFee,
  onCancel,
  notice,
  onNoticeChange,
}: OrderConversationProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [fee, setFee] = useState(SUGGESTED_SHIPPING_FEE);
  const [code, setCode] = useState('');

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [order.messages]);

  const [pickupNote, setPickupNote] = useState('');
  const [confirmShip, setConfirmShip] = useState(false);
  const status = order.apiStatus;
  // "Today", "Yesterday", "12 Dec" above the first step of each day.
  const dayBreaks = useMemo(() => {
    let prev = '';
    let prevTs = 0;
    return order.messages.map((m) => {
      if (!m.at) return '';
      const ts = Date.parse(m.at);
      const label = dayLabel(m.at);
      // Only move forward in time, so a step with an odd time never repeats an earlier day.
      if (label === prev || ts < prevTs) return '';
      prev = label;
      prevTs = ts;
      return label;
    });
  }, [order.messages]);

  /** One step of the order, placed like a chat message (buyer left, this shop right, ShopSafeNG middle). */
  const renderMsg = (msg: ConversationMessage) => {
            if (msg.type === 'text') {
              const isSelf = !msg.fromBuyer;
              return (
                <div key={msg.id} className={`flex items-end gap-2 ${isSelf ? 'justify-end' : 'justify-start'}`}>
                  {!isSelf && (
                    <div className={`mb-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${order.avatarColor} text-xs font-bold text-white`}>
                      {order.avatar}
                    </div>
                  )}
                  <div className={`max-w-[72%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm sm:max-w-[60%] ${isSelf ? 'rounded-br-sm bg-ink text-white' : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-700'}`}>
                    {msg.content}
                    {msg.timestamp && <p className={`mt-1 text-right text-[10px] ${isSelf ? 'text-white/60' : 'text-slate-500'}`}>{msg.timestamp}</p>}
                  </div>
                </div>
              );
            }

            if (msg.type === 'order_card') {
              return (
                <Row key={msg.id} msg={msg} avatar={order.avatar} avatarColor={order.avatarColor}>
                  <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <span className="text-[13px] font-bold text-ink">Order request</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">New</span>
                    </div>
                    <ItemRows items={msg.items} />
                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                      <div className="flex justify-between text-xs text-slate-600"><span>Subtotal</span><span className="font-medium text-slate-700">{money(msg.subtotal ?? 0)}</span></div>
                      {order.pricing && order.pricing.lines.length > 0 && (
                        <OrderDiscounts orderId={order.id} pricing={order.pricing} viewer="vendor" />
                      )}
                      {msg.shippingFee !== undefined && (
                        <div className="flex justify-between text-xs text-slate-600"><span>Delivery fee</span><span className="font-medium text-slate-700">{money(msg.shippingFee)}</span></div>
                      )}
                      <div className="flex justify-between pt-0.5 text-sm font-bold text-ink"><span>Total</span><span>{money(msg.total ?? 0)}</span></div>
                    </div>
                    {msg.at && <p className="mt-2 text-right text-[10px] text-slate-500">{timeLabel(msg.at)}</p>}
                  </div>
                </Row>
              );
            }

            if (msg.type === 'shipping_notification') {
              return (
                <Row key={msg.id} msg={msg} avatar={order.avatar} avatarColor={order.avatarColor}>
                  <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-50 text-blue-500"><Truck size={14} /></span>
                      <span className="text-[13px] font-bold text-ink">Delivery fee set</span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-slate-600"><span>Delivery fee</span><span className="font-medium text-slate-700">{money(msg.shippingFee ?? 0)}</span></div>
                      <div className="flex justify-between text-sm font-bold text-ink"><span>New total</span><span>{money(msg.total ?? 0)}</span></div>
                    </div>
                    {msg.at && <p className="mt-2 text-right text-[10px] text-slate-500">{timeLabel(msg.at)}</p>}
                  </div>
                </Row>
              );
            }

            const at = (label: string) => (msg.at ? `${label} · ${timeLabel(msg.at)}` : label);
            if (msg.type === 'accepted') return <EventChip key={msg.id} tone="emerald" label={at('Order accepted')} />;
            if (msg.type === 'payment_success') return <EventChip key={msg.id} tone="emerald" label={at('Payment received')} />;
            if (msg.type === 'shipped') return <EventChip key={msg.id} tone="blue" label={at('Order shipped')} />;
            if (msg.type === 'delivered') return <EventChip key={msg.id} tone="emerald" label={at('Delivered')} />;

            if (msg.type === 'declined') {
              return (
                <Row key={msg.id} msg={msg} avatar={order.avatar} avatarColor={order.avatarColor}>
                  <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <div className="mb-1 flex items-center gap-2 text-[13px] font-bold text-ink"><X size={14} className="text-red-500" /> {msg.title || 'Order cancelled'}</div>
                    {(msg.lines ?? []).map((line, i) => (
                      <p key={i} className="mt-1 text-xs text-slate-600">{line}</p>
                    ))}
                    {msg.at && <p className="mt-2 text-right text-[10px] text-slate-500">{timeLabel(msg.at)}</p>}
                  </div>
                </Row>
              );
            }

            if (msg.type === 'disputed') {
              return (
                <Row key={msg.id} msg={msg} avatar={order.avatar} avatarColor={order.avatarColor}>
                  <div className="w-full rounded-2xl border border-amber-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                    <div className="mb-1 flex items-center gap-2 text-[13px] font-bold text-ink"><X size={14} className="text-amber-500" /> On hold for review</div>
                    <p className="text-xs text-slate-600">{msg.reason}</p>
                    {msg.at && <p className="mt-2 text-right text-[10px] text-slate-500">{timeLabel(msg.at)}</p>}
                  </div>
                </Row>
              );
            }

            return null;
  };

  return (
    // Phones: a full-screen view over the dashboard header and bottom bar (it has its own back button), so the
    // action buttons at the bottom are never hidden behind the bottom bar. Larger screens: fits inside the page.
    <div className="fixed inset-0 z-50 flex flex-col bg-canvas md:static md:z-auto md:h-[calc(100dvh-9.25rem)] md:overflow-hidden md:rounded-2xl md:border md:border-slate-200/80">
      {/* Header */}
      <div className="flex flex-shrink-0 items-center gap-3 border-b border-slate-200/70 bg-white px-4 py-3 shadow-sm">
        <button onClick={onBack} aria-label="Back to orders" className="-ml-1 p-1 text-slate-600">
          <ArrowLeft size={22} strokeWidth={2} />
        </button>
        <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${order.avatarColor} font-bold text-white`}>
          {order.avatar}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight text-ink">{order.name}</p>
          <p className="text-xs text-slate-500">Buyer</p>
        </div>
        <Link
          href={`/dashboard/messages/order/${order.id}`}
          className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
        >
          Message buyer
        </Link>
      </div>

      {convError && (
        <div className="flex flex-shrink-0 items-center justify-between border-b border-red-100 bg-red-50 px-4 py-2.5">
          <span className="text-sm text-red-600">{convError}</span>
          <button onClick={() => onConvErrorChange('')} className="ml-3 text-lg font-bold leading-none text-red-400 hover:text-red-600">×</button>
        </div>
      )}

      {notice && (
        <div className="flex flex-shrink-0 items-center justify-between border-b border-emerald-100 bg-emerald-50 px-4 py-2.5">
          <span className="text-sm text-emerald-700">{notice}</span>
          <button onClick={() => onNoticeChange?.('')} aria-label="Dismiss" className="ml-3 text-lg font-bold leading-none text-emerald-500 hover:text-emerald-700">×</button>
        </div>
      )}

      {/* Timeline */}
      <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          {order.messages.map((msg, i) => {
            const day = dayBreaks[i];
            const node = renderMsg(msg);
            if (!node) return null;
            return (
              <Fragment key={msg.id}>
                {day && (
                  <div className="my-1 flex justify-center">
                    <span className="rounded-full bg-slate-200/70 px-3 py-0.5 text-[11px] font-semibold text-slate-600">{day}</span>
                  </div>
                )}
                {node}
              </Fragment>
            );
          })}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Action area — always the newest thing in the thread */}
      <div className="flex-shrink-0 border-t border-slate-200/70 bg-white px-3 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] sm:px-4">
        <div className="mx-auto max-w-3xl">
          {status === 'pending_vendor_review' && (
            <div className="flex gap-2">
              <button onClick={() => onAccept(order.id)} className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FA3728] py-3 text-sm font-bold text-white transition-colors hover:bg-[#E31B23]">
                <Check size={15} strokeWidth={3} /> Accept
              </button>
              <button onClick={() => onReject(order.id)} className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50">
                Reject
              </button>
            </div>
          )}

          {status === 'awaiting_shipping_details' && (
            <p className="rounded-full bg-amber-50 py-2.5 text-center text-xs font-semibold text-amber-700">
              Waiting for the buyer to add delivery details. You can set the fee after that.
            </p>
          )}

          {status === 'pending_customer_approval' && (
            <p className="rounded-full bg-amber-50 py-2.5 text-center text-xs font-semibold text-amber-700">Waiting for the buyer to approve your changes</p>
          )}

          {(status === 'shipping_set' || status === 'pickup_requested') && order.address && (
            <p className="mb-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
              <span className="font-semibold text-ink">Deliver to:</span> {order.address}
            </p>
          )}

          {status === 'pickup_requested' && (
            <div className="space-y-2">
              <p className="text-center text-xs font-semibold text-ink">The buyer wants to pick this order up from you.</p>
              <input
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value.slice(0, 300))}
                placeholder="Note (optional): pickup address/time, or why you can't"
                className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink"
              />
              <div className="flex gap-2">
                <button onClick={() => onPickupDecision(order.id, 'agree', pickupNote)} className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FA3728] py-3 text-sm font-bold text-white transition-colors hover:bg-[#E31B23]">
                  <Check size={15} strokeWidth={3} /> Agree to pickup
                </button>
                <button onClick={() => onPickupDecision(order.id, 'decline', pickupNote)} className="flex flex-1 items-center justify-center rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50">
                  Can&apos;t do pickup
                </button>
              </div>
            </div>
          )}

          {status === 'fee_quoted' && (
            <p className="rounded-full bg-amber-50 py-2.5 text-center text-xs font-semibold text-amber-700">Waiting for the buyer to accept your delivery fee</p>
          )}

          {status === 'shipping_set' && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                value={fee}
                onChange={(e) => setFee(Number(e.target.value) || 0)}
                placeholder="Delivery fee"
                className="w-32 rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-ink outline-none focus:border-ink"
              />
              <button onClick={() => onSetShippingFee(order.id, fee)} className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FA3728] py-3 text-sm font-bold text-white transition-colors hover:bg-[#E31B23]">
                <Truck size={15} /> Confirm delivery fee
              </button>
            </div>
          )}

          {(status === 'awaiting_payment') && (
            <p className="rounded-full bg-amber-50 py-2.5 text-center text-xs font-semibold text-amber-700">Awaiting payment from the buyer</p>
          )}

          {status === 'paid' && order.cancelRequest && (
            <p className="mb-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-center text-xs font-semibold text-amber-800">
              You asked the buyer to cancel ({order.cancelRequest.reason}). You can also cancel it yourself below: the buyer is refunded at once.
            </p>
          )}

          {status === 'paid' && !confirmShip && (
            <button onClick={() => setConfirmShip(true)} className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#FA3728] py-3 text-sm font-bold text-white transition-colors hover:bg-[#E31B23]">
              <Truck size={15} /> {order.shippingType === 'pickup' ? 'Ready for pickup' : 'Mark as shipped'}
            </button>
          )}
          {status === 'paid' && confirmShip && (
            <div className="space-y-2 rounded-2xl bg-amber-50 p-3">
              <p className="text-center text-xs font-semibold text-amber-900">
                {order.shippingType === 'pickup'
                  ? 'Only confirm when the order is packed and ready for the buyer to collect.'
                  : 'Only confirm once the package has actually left you (handed to your rider or courier).'}
              </p>
              <div className="flex gap-2">
                <button onClick={() => setConfirmShip(false)} className="flex-1 rounded-full border border-slate-200 bg-white py-2.5 text-sm font-semibold text-ink">Not yet</button>
                <button onClick={() => { setConfirmShip(false); onStartDelivery(order.id); }} className="flex-1 rounded-full bg-[#FA3728] py-2.5 text-sm font-bold text-white">
                  {order.shippingType === 'pickup' ? 'Yes, it\u2019s ready' : 'Yes, it has left'}
                </button>
              </div>
            </div>
          )}

          {status === 'shipped' && (
            <div className="flex items-center gap-2">
              <input
                inputMode="numeric"
                maxLength={12}
                value={code}
                onChange={(e) => setCode(e.target.value.trim())}
                placeholder="Buyer's delivery code"
                aria-label="Buyer's delivery code"
                className="w-full rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold tracking-widest text-ink outline-none focus:border-ink"
              />
              <button
                onClick={() => onConfirmHandover(order.id, code)}
                disabled={!code}
                className="flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#FA3728] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#E31B23] disabled:opacity-40"
              >
                <CheckCircle2 size={15} /> Confirm handover
              </button>
            </div>
          )}

          {status === 'disputed' && (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-center text-[13px] text-amber-900">
              This order is on hold while ShopSafeNG reviews it. If we need anything from you, we will contact you in{' '}
              <Link href="/dashboard/support" className="font-semibold underline">Help &amp; support</Link>.
            </p>
          )}

          {status === 'cancelled' && (
            <p className="rounded-full bg-slate-100 py-2.5 text-center text-xs font-semibold text-slate-600">This order was cancelled</p>
          )}

          {VENDOR_CANCEL.includes(status) && !(status === 'paid' && confirmShip) && (
            <button
              onClick={() => onCancel(order.id)}
              className="mt-2 w-full py-1.5 text-center text-xs font-semibold text-slate-500 underline-offset-2 hover:text-red-600 hover:underline"
            >
              {status === 'paid' ? 'Can\u2019t fulfil this order? Cancel and refund the buyer' : 'Cancel this order'}
            </button>
          )}

          {status === 'delivered' && (
            <p className="rounded-2xl bg-emerald-50 px-4 py-2.5 text-center text-xs font-semibold text-emerald-700">
              Delivered. The buyer can report a problem until {order.disputeUntil ? dateTimeLabel(order.disputeUntil) : 'the 7-day window ends'}; your payout follows.
            </p>
          )}
          {status === 'completed' && (
            <p className="rounded-full bg-emerald-50 py-2.5 text-center text-xs font-semibold text-emerald-700">Completed. Payout sent or on its way</p>
          )}
        </div>
      </div>
    </div>
  );
}
