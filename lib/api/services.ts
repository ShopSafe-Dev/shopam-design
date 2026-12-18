import apiClient, { API_ENDPOINTS } from './config';
import type {
  Order,
  CreateOrderRequest,
  OrderFilters,
  SubCart,
  PaginatedResponse,
  Post,
  CreatePostRequest,
  PostFilters,
  Follow,
  CreateFollowRequest,
  Review,
  CreateReviewRequest,
  SetShippingRequest,
  CustomerApprovalRequest,
  ConfirmHandoverRequest,
} from './types';

const enc = encodeURIComponent;

// Orders Service
export const ordersService = {
  /** The vendor's incoming orders */
  async getVendorOrders(filters?: OrderFilters): Promise<PaginatedResponse<Order>> {
    const response = await apiClient.get<PaginatedResponse<Order>>(API_ENDPOINTS.ORDERS.VENDOR_LIST, { params: filters });
    return response.data;
  },

  /** One order: the filter endpoint works for both sides; buyers fall back to their history. */
  async getOrder(id: string): Promise<Order> {
    try {
      const response = await apiClient.get<Order>(API_ENDPOINTS.ORDERS.DETAIL(id));
      return response.data;
    } catch {
      const hist = await apiClient.get<PaginatedResponse<Order>>(API_ENDPOINTS.ORDERS.HISTORY);
      const match = hist.data.results?.find((o) => o.id === id);
      if (match) return match;
      throw new Error('Order not found');
    }
  },

  /** Place a new order (one per shop in the cart) */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async createOrder(data: CreateOrderRequest, _snapshot?: SubCart): Promise<Order[]> {
    const response = await apiClient.post<Order[]>(API_ENDPOINTS.ORDERS.PLACE, data);
    return Array.isArray(response.data) ? response.data : [response.data as unknown as Order];
  },

  /** Vendor accepts the order */
  async acceptOrder(orderId: string): Promise<void> {
    await apiClient.post(API_ENDPOINTS.ORDERS.VENDOR_REVIEW(orderId), { action: 'accept' });
  },

  /** Vendor declines the order with a reason (restocks, tells the buyer) */
  async rejectOrder(orderId: string, reason: string): Promise<void> {
    await apiClient.post(API_ENDPOINTS.ORDERS.VENDOR_REVIEW(orderId), { action: 'decline', reason });
  },

  /** Delivery: customer accepts the shop's delivery fee (opens checkout). */
  async acceptFee(orderId: string): Promise<void> {
    await apiClient.post(`/api/commerce/orders/${enc(orderId)}/accept-fee`);
  },

  /** Pickup: the shop agrees (checkout opens for the buyer) or declines (buyer chooses delivery). */
  async pickupDecision(orderId: string, action: 'agree' | 'decline', note = ''): Promise<void> {
    await apiClient.post(`/api/commerce/orders/${enc(orderId)}/pickup-decision`, { action, note });
  },

  /** Customer cancels an unpaid order (any step before payment). */
  async cancelOrder(orderId: string, reason = ''): Promise<void> {
    await apiClient.post(`/api/commerce/orders/${enc(orderId)}/cancel`, { reason });
  },

  /**
   * Vendor cancels (reason required). Unpaid: cancelled at once. Paid, not shipped: the customer is ASKED;
   * the returned message says which happened.
   */
  /** Shop cancels. Unpaid: cancelled at once. Paid (not shipped): cancelled and refunded at once; counts against the shop. */
  async vendorCancelOrder(orderId: string, reasonCode: string, note = ''): Promise<string> {
    const response = await apiClient.post<{ detail?: string }>(`/api/commerce/orders/${enc(orderId)}/vendor-cancel`, {
      reason_code: reasonCode,
      reason: note,
    });
    return response.data?.detail ?? '';
  },

  /** Customer reports the shop's cancellation of their paid order (staff review it; refund is not affected). */
  async reportCancellation(orderId: string, details: string): Promise<string> {
    const response = await apiClient.post<{ detail?: string }>(`/api/commerce/orders/${enc(orderId)}/report-cancel`, { details });
    return response.data?.detail ?? '';
  },

  /** Customer answers the shop's request to cancel a paid order: agree (cancel + refund) or decline (shop ships). */
  async answerCancel(orderId: string, action: 'agree' | 'decline'): Promise<string> {
    const response = await apiClient.post<{ detail?: string }>(`/api/commerce/orders/${enc(orderId)}/cancel-answer`, { action });
    return response.data?.detail ?? '';
  },

  /** Vendor sets the delivery fee */
  async setShippingFee(orderId: string, shippingFee: string): Promise<void> {
    await apiClient.post(API_ENDPOINTS.ORDERS.SET_SHIPPING_FEE(orderId), { shipping_fee: shippingFee });
  },

  /** Vendor marks the order as shipped */
  async startDelivery(orderId: string): Promise<void> {
    await apiClient.patch(API_ENDPOINTS.ORDERS.START_DELIVERY(orderId));
  },

  /** Customer accepts or rejects vendor changes (only when ORDER_VENDOR_MODIFY is on in the backend) */
  async customerApprove(orderId: string, data: CustomerApprovalRequest): Promise<void> {
    await apiClient.post(API_ENDPOINTS.ORDERS.CUSTOMER_APPROVE(orderId), data);
  },

  /** Customer provides delivery or pickup details */
  async setShipping(orderId: string, data: SetShippingRequest): Promise<void> {
    await apiClient.post(API_ENDPOINTS.ORDERS.SET_SHIPPING(orderId), data);
  },

  /** Customer confirms delivery with the handover code */
  async confirmHandover(orderId: string, data: ConfirmHandoverRequest): Promise<{ status: string; payout_date: string }> {
    const response = await apiClient.post<{ status: string; payout_date: string }>(
      API_ENDPOINTS.ORDERS.CONFIRM_HANDOVER(orderId),
      data
    );
    return response.data;
  },

  /** Customer's order history (paginated, newest first) */
  async getOrderHistory(page = 1, pageSize = 20): Promise<PaginatedResponse<Order>> {
    const response = await apiClient.get<PaginatedResponse<Order>>(API_ENDPOINTS.ORDERS.HISTORY, {
      params: { page, page_size: pageSize },
    });
    return response.data;
  },
};

// Posts Service
export const postsService = {
  async getPosts(filters?: PostFilters): Promise<PaginatedResponse<Post>> {
    const response = await apiClient.get<PaginatedResponse<Post>>(API_ENDPOINTS.POSTS.LIST, { params: filters });
    return response.data;
  },

  async getPost(id: number): Promise<Post> {
    const response = await apiClient.get<Post>(API_ENDPOINTS.POSTS.DETAIL(id));
    return response.data;
  },

  /** Create post (vendor only) */
  async createPost(data: CreatePostRequest): Promise<Post> {
    const formData = new FormData();
    formData.append('caption', data.caption);
    (data.media ?? []).forEach((file) => formData.append('media', file));
    (data.product_ids ?? []).forEach((id) => formData.append('product_ids', id));
    // Videos were uploaded straight to S3 (lib/feed/video.ts); send their keys and poster frames.
    (data.video_keys ?? []).forEach((key) => formData.append('video_keys', key));
    (data.posters ?? []).forEach((p, i) => p && formData.append(`poster_${i}`, p, `poster_${i}.jpg`));
    const response = await apiClient.post<Post>(API_ENDPOINTS.POSTS.CREATE, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
};

// Follows Service
export const followsService = {
  async followVendor(data: CreateFollowRequest): Promise<Follow> {
    const response = await apiClient.post<Follow>(API_ENDPOINTS.FOLLOWS.CREATE, data);
    return response.data;
  },

  async unfollowVendor(id: number): Promise<void> {
    await apiClient.delete(API_ENDPOINTS.FOLLOWS.DELETE(id));
  },
};

// Reviews Service
export const reviewsService = {
  /** Published reviews of one product (GET /api/reviews/products/<id>/reviews/), newest first. */
  async getReviews(productId: string): Promise<Review[]> {
    const response = await apiClient.get<any>(API_ENDPOINTS.REVIEWS.PRODUCT_LIST(productId), {
      params: { page_size: 50 },
    });
    const rows: any[] = Array.isArray(response.data) ? response.data : response.data?.results ?? [];
    return rows.map((r) => ({
      id: r.id,
      customer: r.reviewer?.name ?? '',
      reviewer_name: r.reviewer?.name ?? '',
      product: r.product ?? null,
      order: null,
      rating: r.rating,
      comment: [r.title, r.body].filter(Boolean).join(' - ') || undefined,
      created_at: r.created_at,
    }));
  },

  async createReview(data: CreateReviewRequest): Promise<Review> {
    const response = await apiClient.post<Review>(API_ENDPOINTS.REVIEWS.CREATE, data);
    return response.data;
  },
};
