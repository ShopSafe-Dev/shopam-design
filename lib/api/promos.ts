import apiClient from './config';
import type { OrderPricing } from './types';

// ── cart preview ─────────────────────────────────────────────────────────────

export interface QuoteItem {
  item_id: string;
  title: string;
  qty: number;
  line_total: string;
  /** vendor-funded discount on the whole line */
  discount: string;
  labels: string[];
}

export interface QuoteDiscount {
  label: string;
  amount: string;
  /** vendor = shop sale; platform = ShopSafeNG promo */
  funded_by: 'vendor' | 'platform';
  item_id: string | null;
  title: string;
}

export interface QuoteShop {
  vendor_id: string;
  items: QuoteItem[];
  /** items before discounts (same basis as the cart's item prices) */
  items_total: string;
  vendor_discount: string;
  platform_discount: string;
  tax: string;
  total: string;
  discounts: QuoteDiscount[];
  nudges: string[];
}

export interface Quote {
  shops: QuoteShop[];
  promo: { id: string; name: string; code: string; kind: 'code' | 'automatic'; label: string; amount: string } | null;
  code: string;
  code_error: string;
  nudges: string[];
  fee_cap_note: string;
}

export const promosApi = {
  async quote(code: string, target?: { type: 'cart' | 'subcart'; id?: string }): Promise<Quote> {
    const { data } = await apiClient.post<Quote>('/api/promos/quote', {
      code,
      target_type: target?.type ?? 'cart',
      target_id: target?.id,
    });
    return data;
  },
  async addOrderCode(orderId: string, code: string): Promise<{ pricing: OrderPricing; grand_total: string }> {
    return (await apiClient.post(`/api/promos/orders/${orderId}/code`, { code })).data;
  },
  async removeOrderCode(orderId: string): Promise<{ pricing: OrderPricing; grand_total: string }> {
    return (await apiClient.delete(`/api/promos/orders/${orderId}/code`)).data;
  },
};

// ── vendor sales ─────────────────────────────────────────────────────────────

export type SaleKind = 'percent' | 'fixed' | 'bogo';
export type SaleScope = 'all' | 'products' | 'categories';

export interface VendorSaleInput {
  name: string;
  kind: SaleKind;
  value: string;
  scope: SaleScope;
  products: string[];
  categories: string[];
  buy_quantity: number;
  get_quantity: number;
  get_product: string | null;
  min_spend: string;
  min_items: number;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
}

export interface VendorSale extends VendorSaleInput {
  id: string;
  label: string;
  state: 'live' | 'scheduled' | 'paused' | 'ended';
  product_titles: string[];
  get_product_title: string;
  created_at: string;
}

export const vendorSalesApi = {
  async list(): Promise<VendorSale[]> {
    return (await apiClient.get<{ results: VendorSale[] }>('/api/promos/vendor/sales')).data.results;
  },
  async create(data: VendorSaleInput): Promise<VendorSale> {
    return (await apiClient.post<VendorSale>('/api/promos/vendor/sales', data)).data;
  },
  async update(id: string, data: Partial<VendorSaleInput>): Promise<VendorSale> {
    return (await apiClient.patch<VendorSale>(`/api/promos/vendor/sales/${id}`, data)).data;
  },
  async end(id: string): Promise<VendorSale> {
    return (await apiClient.post<VendorSale>(`/api/promos/vendor/sales/${id}/end`)).data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/api/promos/vendor/sales/${id}`);
  },
};

// ── staff promos ─────────────────────────────────────────────────────────────

export interface PlatformPromoInput {
  name: string;
  kind: 'code' | 'automatic';
  code: string | null;
  discount_type: 'percent' | 'fixed';
  value: string;
  max_discount: string | null;
  scope: 'all' | 'categories' | 'products' | 'vendors';
  categories: string[];
  products: string[];
  vendors: string[];
  min_spend: string;
  min_items: number;
  max_items: number | null;
  first_order_only: boolean;
  max_uses: number | null;
  max_uses_per_user: number | null;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
}

export interface PlatformPromo extends PlatformPromoInput {
  id: string;
  label: string;
  state: 'live' | 'scheduled' | 'paused' | 'ended';
  uses?: number;
  cost?: string;
  product_titles?: Record<string, string>;
  vendor_names?: Record<string, string>;
  created_at: string;
}

export const staffPromosApi = {
  async list(): Promise<{ results: PlatformPromo[]; fee_rate: string }> {
    return (await apiClient.get('/api/promos/staff/promos')).data;
  },
  async get(id: string): Promise<PlatformPromo> {
    return (await apiClient.get<PlatformPromo>(`/api/promos/staff/promos/${id}`)).data;
  },
  async create(data: PlatformPromoInput): Promise<PlatformPromo> {
    return (await apiClient.post<PlatformPromo>('/api/promos/staff/promos', data)).data;
  },
  async update(id: string, data: Partial<PlatformPromoInput>): Promise<PlatformPromo> {
    return (await apiClient.patch<PlatformPromo>(`/api/promos/staff/promos/${id}`, data)).data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/api/promos/staff/promos/${id}`);
  },
  async lookup(type: 'product' | 'vendor', q: string): Promise<{ id: string; label: string }[]> {
    return (await apiClient.get('/api/promos/staff/lookup', { params: { type, q } })).data.results;
  },
};

/** DRF field errors -> one readable line. */
export function promoError(err: unknown, fallback = 'Something went wrong.'): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    if (typeof d.error === 'string') return d.error;
    const first = Object.entries(d)[0];
    if (first) {
      const [k, v] = first;
      const msg = Array.isArray(v) ? v[0] : v;
      if (typeof msg === 'string') return k === 'non_field_errors' || k === 'detail' ? msg : `${k.replace(/_/g, ' ')}: ${msg}`;
    }
  }
  return fallback;
}
