import type { Order } from '@/lib/api/types';

/**
 * Real date and time of each order step, for the order chats (buyer and vendor).
 * Uses the dedicated timestamps first, then status_times (when the order first reached a status).
 */
export function stepTimes(o: Order) {
  const t = o.status_times ?? {};
  const first = (...keys: string[]) => keys.map((k) => t[k]).find(Boolean) ?? null;
  return {
    placed: o.created_at ?? null,
    changes: first('pending_customer_approval'),
    // The shop accepted: the first status after review.
    accepted: first('awaiting_shipping_details', 'pending_customer_approval', 'shipping_set', 'pickup_requested', 'fee_quoted', 'awaiting_payment'),
    deliveryDetails: first('shipping_set'),
    pickupRequested: first('pickup_requested'),
    feeQuoted: first('fee_quoted'),
    readyToPay: first('awaiting_payment'),
    paid: o.paid_at ?? first('paid'),
    shipped: o.shipped_at ?? first('shipped'),
    delivered: o.delivered_at ?? first('delivered'),
    completed: first('completed'),
    cancelled: first('cancelled') ?? (o.status === 'cancelled' ? o.updated_at ?? null : null),
    disputed: first('disputed') ?? (o.status === 'disputed' ? o.updated_at ?? null : null),
  };
}

export const REFUND_LABEL: Record<string, string> = {
  pending: 'Refund pending',
  processing: 'Refund on the way',
  refunded: 'Refunded',
  failed: 'Refund delayed: our team is sorting it out',
};

/**
 * Title and text for a cancelled order, from the point of view of the person reading it.
 * side: which side the card sits on in the chat (who did it).
 */
export function cancelStory(o: Order, viewer: 'customer' | 'vendor', shopName: string, buyerName: string) {
  const by = o.cancelled_by || '';
  const reason = (o.cancel_reason || '').trim();
  const paid = Boolean(o.paid_at) || Boolean(o.refund_status);
  const refund = o.refund_status ? REFUND_LABEL[o.refund_status] ?? '' : '';
  let title = 'Order cancelled';
  let side: 'customer' | 'vendor' | 'system' = 'system';
  if (by === 'customer') {
    side = 'customer';
    title = viewer === 'customer' ? 'You cancelled this order' : `${buyerName} cancelled this order`;
  } else if (by === 'vendor') {
    side = 'vendor';
    if (paid) title = viewer === 'vendor' ? 'You cancelled this order' : `${shopName} cancelled this order`;
    else title = viewer === 'vendor' ? 'You declined this order' : `${shopName} declined this order`;
  } else if (by === 'system') {
    title = 'Order cancelled automatically';
  } else if (by === 'staff') {
    title = 'Cancelled by ShopSafeNG';
  }
  const lines: string[] = [];
  if (reason) lines.push(by === 'customer' || by === 'vendor' ? `Reason: ${reason}` : reason);
  if (!reason && !by) lines.push('This order was cancelled.');
  if (paid) {
    lines.push(
      viewer === 'customer'
        ? `Bank transfer payments go back to the account you paid from; card payments go to your refund account.${refund ? ` ${refund}.` : ''}`
        : `The buyer is refunded. There is no payout for this order.${refund ? ` ${refund}.` : ''}`
    );
  }
  return { title, side, lines };
}
