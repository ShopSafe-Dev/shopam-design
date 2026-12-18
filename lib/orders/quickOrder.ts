import { notifyCartUpdated } from '@/lib/api/cart';
import { cartService, ordersService } from '@/lib/api';

/**
 * Quick order: put the item in the cart, then order THAT cart line straight away (target_type 'item').
 * Returns the new order's id; the caller opens /chats/<id> (the order page).
 * If the same product/options are already in the cart, the cart merges them and the whole line is ordered.
 */
export async function quickOrder(opts: {
  productId: string;
  quantity?: number;
  variantId?: string | null;
  addonIds?: string[];
}): Promise<string> {
  const line = await cartService.addToCart({
    product_id: opts.productId,
    quantity: opts.quantity ?? 1,
    variant_id: opts.variantId ?? null,
    addon_ids: opts.addonIds ?? [],
  });
  if (!line || typeof line !== 'object' || !('id' in line) || !line.id) {
    throw new QuickOrderError('Sign in to order.');
  }
  const orders = await ordersService.createOrder({ target_type: 'item', target_id: String(line.id) });
  notifyCartUpdated();
  const id = orders[0]?.id;
  if (!id) throw new QuickOrderError('The order was not created. Please try again.');
  return String(id);
}

export class QuickOrderError extends Error {}

/** A message a shopper can act on, from whatever the server (or the browser) said. */
export function quickOrderError(err: unknown): string {
  if (err instanceof QuickOrderError) return err.message;
  const res = (err as { response?: { status?: number; data?: unknown } })?.response;
  const data = res?.data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    for (const key of ['error', 'promo_code', 'detail', 'message']) {
      const v = d[key];
      const msg = Array.isArray(v) ? v[0] : v;
      if (typeof msg === 'string' && msg) return msg;
    }
  }
  if (res?.status === 401) return 'Sign in to order.';
  if (res?.status && res.status >= 500) return `The server could not place the order (error ${res.status}). Please try again shortly.`;
  if (!res) return 'No connection. Check your internet and try again.';
  return 'Could not place the order. Please try again.';
}
