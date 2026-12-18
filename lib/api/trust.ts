import apiClient from './config';

export type ReportTarget = 'post' | 'product' | 'shop' | 'user' | 'story';

export const REPORT_REASONS: { value: string; label: string }[] = [
  { value: 'scam', label: 'Scam or fraud' },
  { value: 'fake', label: 'Fake or counterfeit' },
  { value: 'prohibited', label: 'Prohibited item' },
  { value: 'misleading', label: 'Misleading or false' },
  { value: 'offensive', label: 'Offensive or hateful' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Something else' },
];

export interface StaffReport {
  id: string;
  target_type: ReportTarget;
  target_id: string;
  target_label: string;
  shop_id: string | null;
  shop_name: string;
  reason: string;
  reason_label: string;
  details: string;
  reporter_email: string;
  status: 'open' | 'actioned' | 'dismissed';
  action: string;
  staff_note: string;
  created_at: string;
  handled_at: string | null;
  reports_on_target: number;
}

export interface RiskFlag {
  id: string;
  vendor_id: string;
  vendor_name: string;
  kind: string;
  kind_label: string;
  detail: string;
  hold_payouts: boolean;
  status: 'open' | 'cleared';
  created_at: string;
  cleared_at: string | null;
  cleared_by_email: string;
  note: string;
  unpaid_orders: number;
}

export const trustApi = {
  async report(target_type: ReportTarget, target_id: string, reason: string, details: string): Promise<string> {
    const { data } = await apiClient.post('/api/trust/reports', { target_type, target_id, reason, details });
    return data?.message ?? 'Thanks. Our team will look at it.';
  },
  async summary(): Promise<{ open_reports: number; open_flags: number }> {
    return (await apiClient.get('/api/trust/staff/summary')).data;
  },
  async reports(status = 'open'): Promise<StaffReport[]> {
    return (await apiClient.get('/api/trust/staff/reports', { params: { status } })).data.results;
  },
  async act(id: string, action: 'dismiss' | 'remove_content' | 'suspend_shop' | 'actioned', note: string): Promise<void> {
    await apiClient.post(`/api/trust/staff/reports/${id}/action`, { action, note });
  },
  async flags(status = 'open'): Promise<RiskFlag[]> {
    return (await apiClient.get('/api/trust/staff/flags', { params: { status } })).data.results;
  },
  async clearFlag(id: string, note: string): Promise<void> {
    await apiClient.post(`/api/trust/staff/flags/${id}/clear`, { note });
  },
};
