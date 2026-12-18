import { dateTimeLabel, listStamp } from '@/app/components/chat/time';
import { cancelStory, stepTimes } from '@/lib/orders/timeline';
import type { Order as APIOrder, OrderStatus as APIOrderStatus } from '@/lib/api/types';

/* ─────────────── UI Types ─────────────── */
export type UIOrderStatus = 'All' | 'Pending' | 'Confirmed' | 'Completed' | 'Declined';

export interface UIOrderItem {
  /** Order line id (needed to propose a new quantity). */
  id?: string;
  name: string;
  price: string;
  unitPrice: number;
  quantity: number;
  image?: string;
}

export type ConvMsgType =
  | 'order_card'
  | 'accepted'
  | 'shipping_notification'
  | 'payment_success'
  | 'shipped'
  | 'delivered'
  | 'declined'
  | 'disputed'
  | 'text';

export interface ConversationMessage {
  id: string;
  type: ConvMsgType;
  timestamp: string;
  fromBuyer?: boolean;
  items?: UIOrderItem[];
  subtotal?: number;
  total?: number;
  shippingFee?: number;
  address?: string;
  reason?: string;
  content?: string;
  /** Real time of the step (ISO), for the day separators and the time inside the bubble. */
  at?: string | null;
  /** Who it came from: the buyer (left), this shop (right) or ShopSafeNG (middle). */
  side?: 'buyer' | 'shop' | 'system';
  /** Cancelled card: title and lines from the point of view of the shop. */
  title?: string;
  lines?: string[];
}

export interface UIOrder {
  id: string;
  /** Buyer's USER id: the chat recipient. */
  customerId: string;
  name: string;
  item: string;
  items: UIOrderItem[];
  price: string;
  time: string;
  status: Exclude<UIOrderStatus, 'All'>;
  apiStatus: APIOrderStatus;
  avatar: string;
  avatarColor: string;
  unreadCount?: number;
  messages: ConversationMessage[];
  /** Discounts on the order (promos app): shop sales and ShopSafeNG promos. */
  pricing?: APIOrder['pricing'];
  shippingType?: 'delivery' | 'pickup' | null;
  /** Delivery address the buyer typed. */
  address?: string;
  /** Delivered: the buyer can report a problem until then; the payout follows. */
  disputeUntil?: string | null;
  /** This vendor asked the buyer to cancel the paid order; waiting for the answer. */
  cancelRequest?: { reason: string; requested_at: string } | null;
  /** Reasons the shop can pick when cancelling (from the server). */
  cancelReasons?: { code: string; label: string }[];
}

/* ─────────────── Status mapping ─────────────── */
export const AVATAR_COLORS = [
  'bg-[#FA3728]', 'bg-emerald-500', 'bg-blue-500',
  'bg-amber-500', 'bg-purple-500', 'bg-teal-500',
];

export function apiStatusToUI(status: APIOrderStatus): Exclude<UIOrderStatus, 'All'> {
  switch (status) {
    case 'pending_vendor_review':
    case 'pending_customer_approval':
      return 'Pending';
    case 'awaiting_shipping_details':
    case 'shipping_set':
    case 'pickup_requested':
    case 'fee_quoted':
    case 'awaiting_payment':
    case 'paid':
    case 'shipped':
    case 'delivered':
    case 'disputed':
      return 'Confirmed';
    case 'completed':
    case 'cancelled':
      return 'Completed';
  }
}

const PAID = ['paid', 'shipped', 'delivered', 'completed'];
const SHIPPED = ['shipped', 'delivered', 'completed'];
const DELIVERED = ['delivered', 'completed'];
const ACCEPTED = [
  'pending_customer_approval', 'awaiting_shipping_details', 'shipping_set', 'pickup_requested', 'fee_quoted',
  'awaiting_payment', 'paid', 'shipped', 'delivered', 'completed',
];

/**
 * Builds an append-only event timeline for the vendor conversation. Each status
 * milestone is its own message, so the thread reads chronologically instead of
 * one card whose badge mutates.
 */
export function transformOrder(order: APIOrder): UIOrder {
  const at = stepTimes(order);
  const colorIndex = order.customer.charCodeAt(0) % AVATAR_COLORS.length;
  const shortId = order.customer.substring(0, 8).toUpperCase();
  const buyerName = order.customer_name || `Buyer #${shortId}`;
  const avatar = (order.customer_name || shortId).substring(0, 2).toUpperCase();
  // List row: time today, else "Yesterday" / weekday / date. Timeline cards: the step's real date and time.
  const time = listStamp(order.created_at);
  const placedAt = dateTimeLabel(order.created_at);

  // The price frozen on the order (VAT and add-ons included), not the product's price today.
  const unitOf = (item: (typeof order.items)[number]) =>
    parseFloat(item.unit_price ?? '') || parseFloat(item.product_details.price) || 0;
  const items: UIOrderItem[] = order.items.map((item) => ({
    id: item.id,
    name: item.product_details.title,
    unitPrice: unitOf(item),
    price: `₦${unitOf(item).toLocaleString('en-NG')}`,
    quantity: item.vendor_proposed_quantity ?? item.quantity,
    image: item.product_details.images?.[0]?.image_url,
  }));

  const deliveryFee = order.shipping_fee ? parseFloat(order.shipping_fee) : 0;
  const grandTotal = parseFloat(order.grand_total || '0') || 0;
  // grand_total already has discounts taken off; the subtotal shown is before them (lines listed separately).
  const discounts = (order.pricing?.lines ?? []).reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
  const subtotal = Math.max(0, grandTotal - deliveryFee + discounts);

  const messages: ConversationMessage[] = [];

  // 1. Order request (immutable)
  messages.push({
    id: `order-${order.id}`,
    type: 'order_card',
    timestamp: placedAt,
    at: at.placed,
    side: 'buyer',
    fromBuyer: true,
    items,
    subtotal,
    shippingFee: deliveryFee || undefined,
    total: grandTotal,
    address: order.shipping_address ?? undefined,
  });

  // 2. Changes proposed (awaiting buyer)
  if (order.status === 'pending_customer_approval') {
    messages.push({ id: `changes-${order.id}`, type: 'shipping_notification', timestamp: dateTimeLabel(at.changes), at: at.changes, side: 'shop', items, subtotal, shippingFee: deliveryFee || undefined, total: grandTotal });
  }

  // 3. Vendor accepted
  if (ACCEPTED.includes(order.status)) {
    messages.push({ id: `accepted-${order.id}`, type: 'accepted', timestamp: dateTimeLabel(at.accepted), at: at.accepted, side: 'shop', total: grandTotal });
  }

  // 4. Delivery fee set
  if (deliveryFee > 0 && ACCEPTED.includes(order.status)) {
    messages.push({ id: `shipping-${order.id}`, type: 'shipping_notification', timestamp: dateTimeLabel(at.feeQuoted), at: at.feeQuoted, side: 'shop', shippingFee: deliveryFee, subtotal, total: grandTotal });
  }

  // 5. Payment received
  if (PAID.includes(order.status) || (order.status === 'disputed' && order.paid_at)) {
    messages.push({ id: `payment-${order.id}`, type: 'payment_success', timestamp: dateTimeLabel(at.paid), at: at.paid, side: 'system', total: grandTotal });
  }

  // 6. Shipped
  if (SHIPPED.includes(order.status) || (order.status === 'disputed' && order.shipped_at)) {
    messages.push({ id: `shipped-${order.id}`, type: 'shipped', timestamp: dateTimeLabel(at.shipped), at: at.shipped, side: 'shop' });
  }

  // 7. Delivered
  if (DELIVERED.includes(order.status) || (order.status === 'disputed' && order.delivered_at)) {
    messages.push({ id: `delivered-${order.id}`, type: 'delivered', timestamp: dateTimeLabel(at.delivered), at: at.delivered, side: 'system' });
  }

  // 8. Cancelled: who did it, why, and the refund when it was paid.
  if (order.status === 'cancelled') {
    const story = cancelStory(order, 'vendor', order.vendor_name || 'Your shop', buyerName);
    messages.push({
      id: `declined-${order.id}`,
      type: 'declined',
      timestamp: dateTimeLabel(at.cancelled),
      at: at.cancelled,
      side: story.side === 'customer' ? 'buyer' : story.side === 'vendor' ? 'shop' : 'system',
      title: story.title,
      lines: story.lines,
    });
  }

  // 9. Disputed
  if (order.status === 'disputed') {
    messages.push({ id: `disputed-${order.id}`, type: 'disputed', timestamp: dateTimeLabel(at.disputed), at: at.disputed, side: 'system', reason: 'On hold while ShopSafeNG reviews this order. We will contact you in Help & support if we need anything.' });
  }

  const firstItem = order.items[0];
  const itemSummary = firstItem
    ? `${firstItem.product_details.title} × ${firstItem.quantity}`
    : 'No items';

  return {
    id: order.id,
    customerId: order.customer,
    name: buyerName,
    item: itemSummary,
    items,
    price: `₦${grandTotal.toLocaleString('en-NG')}`,
    time,
    status: apiStatusToUI(order.status),
    apiStatus: order.status,
    avatar,
    avatarColor: AVATAR_COLORS[colorIndex],
    unreadCount: order.status === 'pending_vendor_review' ? 1 : undefined,
    messages,
    shippingType: order.shipping_type ?? null,
    address: order.shipping_address ?? undefined,
    cancelRequest: order.workflow?.cancel_request ?? null,
    cancelReasons: order.workflow?.cancel_reasons ?? [],
    disputeUntil: order.dispute_until ?? null,
    pricing: order.pricing ?? null,
  };
}
