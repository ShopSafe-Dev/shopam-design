import apiClient from './config';

export type RefundTab = 'todo' | 'waiting' | 'done';

export interface StaffRefund {
  payment_id: string;
  order_id: string | null;
  order_ref: string;
  amount: string;
  paid_at: string | null;
  /** not_started | failed | processing | refunded */
  refund_status: string;
  failure_reason: string;
  attempts: number;
  refund_reference: string;
  refunded_at: string | null;
  by_hand: boolean;
  updated_at: string;
  source: string;
  cancel_reason: string;
  dispute_id: string | null;
  vendor_paid: boolean;
  can_retry: boolean;
  customer: { name: string; email: string; phone: string; user_id: string | null };
  shop: string;
  /** Customer's refund account on file; null = ask for one through support. */
  refund_account: { bank_name: string; bank_code: string; account_number: string; account_name: string; updated_at: string } | null;
}

export interface StaffRefundList {
  tab: RefundTab;
  counts: { todo: number; waiting: number };
  results: StaffRefund[];
}

/** Staff Refunds page (commerce/staff_refunds.py). */
export const staffRefunds = {
  async list(tab: RefundTab): Promise<StaffRefundList> {
    return (await apiClient.get<StaffRefundList>('/api/commerce/staff/refunds', { params: { tab } })).data;
  },
  async retry(paymentId: string): Promise<{ result: string; row: StaffRefund }> {
    return (await apiClient.post(`/api/commerce/staff/refunds/${paymentId}/retry`)).data;
  },
  async markRefunded(paymentId: string, reference: string, note: string): Promise<{ row: StaffRefund }> {
    return (await apiClient.post(`/api/commerce/staff/refunds/${paymentId}/mark-refunded`, { reference, note })).data;
  },
};
