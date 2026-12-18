import apiClient from './config';
import type { BankLookup } from './types';

export interface RefundAccount {
  bank_code: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  updated_at: string;
}

/**
 * The customer's refund bank account on file (accounts/refund_account.py). Our payment partner cannot refund
 * card payments for now, so those refunds are sent here.
 */
export const refundAccountApi = {
  async get(): Promise<RefundAccount | null> {
    return (await apiClient.get<{ account: RefundAccount | null }>('/api/accounts/refund-account')).data.account;
  },
  async resolve(accountNumber: string, bankCode: string): Promise<BankLookup> {
    return (await apiClient.post<BankLookup>('/api/accounts/refund-account/resolve', { account_number: accountNumber, bank_code: bankCode })).data;
  },
  async confirm(accountNumber: string, bankCode: string, password?: string): Promise<RefundAccount> {
    const res = await apiClient.post<{ account: RefundAccount }>('/api/accounts/refund-account/confirm', {
      account_number: accountNumber,
      bank_code: bankCode,
      confirm: true,
      ...(password ? { password } : {}),
    });
    return res.data.account;
  },
  async remove(password: string): Promise<void> {
    await apiClient.delete('/api/accounts/refund-account', { data: { password } });
  },
};

/** Shown wherever we ask for it. */
export const REFUND_ACCOUNT_WHY =
  'Because of our payment partner’s rules, we can’t refund card payments to cards for now. If an order is cancelled or a refund is approved, we send your money to this bank account instead.';
