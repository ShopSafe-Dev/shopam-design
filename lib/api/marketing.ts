import apiClient from './config';

// ── user side ────────────────────────────────────────────────────────────────

export interface EmailCategory {
  key: string;
  label: string;
  description: string;
  on: boolean;
}

export interface EmailPrefs {
  categories: EmailCategory[];
  /** "bounce" when emails to this address bounce: nothing is sent even if categories are on. */
  blocked: string;
  /** Masked address, only on the email-link endpoints. */
  email?: string;
  /** Only after an unsubscribe: what the user was removed from. */
  unsubscribed_from?: string;
}

const toBody = (changes: Record<string, boolean>) => ({ categories: changes });

export const marketingApi = {
  async mine(): Promise<EmailPrefs> {
    return (await apiClient.get<EmailPrefs>('/api/marketing/preferences')).data;
  },
  async saveMine(changes: Record<string, boolean>): Promise<EmailPrefs> {
    return (await apiClient.put<EmailPrefs>('/api/marketing/preferences', toBody(changes))).data;
  },
  async byToken(t: string): Promise<EmailPrefs> {
    return (await apiClient.get<EmailPrefs>('/api/marketing/preferences/token', { params: { t } })).data;
  },
  async saveByToken(t: string, changes: Record<string, boolean>): Promise<EmailPrefs> {
    return (await apiClient.put<EmailPrefs>('/api/marketing/preferences/token', toBody(changes), { params: { t } })).data;
  },
  async unsubscribe(t: string, all = false): Promise<EmailPrefs> {
    return (await apiClient.post<EmailPrefs>('/api/marketing/unsubscribe', { t, all })).data;
  },
};

// ── staff side ───────────────────────────────────────────────────────────────

export type CampaignStatus = 'draft' | 'scheduled' | 'preparing' | 'sending' | 'paused' | 'sent' | 'cancelled';
export type AudienceRoles = 'all' | 'customers' | 'vendors';

export interface Audience {
  roles: AudienceRoles;
  active_days: number | null;
}

export interface CampaignInput {
  name: string;
  category: string;
  audience: Audience;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  image_url: string;
  button_label: string;
  button_url: string;
}

export interface Campaign extends CampaignInput {
  id: string;
  category_label: string;
  status: CampaignStatus;
  status_note: string;
  scheduled_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_by_email: string;
  created_at: string;
  updated_at: string;
  editable: boolean;
  recipients_total: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  delivered_count: number;
  opened_count: number;
  clicked_count: number;
  bounced_count: number;
  complained_count: number;
  unsubscribed_count: number;
  rates: Record<'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'unsubscribed', number | null>;
  links?: { url: string; clicks: number }[];
}

export interface MarketingOverview {
  categories: { key: string; label: string; customers: number; vendors: number; vendor_only: boolean }[];
  verified_users: number;
  suppressed: Record<string, number>;
  quota: { max_24h: number | null; max_rate: number | null; sent_24h: number | null } | null;
  quota_share: number;
  send_rate: number;
  from_email: string;
  setup_problem: string;
}

const S = '/api/marketing/staff';

export const marketingStaffApi = {
  async overview(): Promise<MarketingOverview> {
    return (await apiClient.get<MarketingOverview>(`${S}/overview`)).data;
  },
  async list(): Promise<Campaign[]> {
    return (await apiClient.get<{ results: Campaign[] }>(`${S}/campaigns`)).data.results;
  },
  async get(id: string): Promise<Campaign> {
    return (await apiClient.get<Campaign>(`${S}/campaigns/${id}`)).data;
  },
  async create(data: Partial<CampaignInput>): Promise<Campaign> {
    return (await apiClient.post<Campaign>(`${S}/campaigns`, data)).data;
  },
  async update(id: string, data: Partial<CampaignInput>): Promise<Campaign> {
    return (await apiClient.patch<Campaign>(`${S}/campaigns/${id}`, data)).data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`${S}/campaigns/${id}`);
  },
  async audienceCount(category: string, audience: Audience): Promise<number> {
    return (await apiClient.post<{ count: number }>(`${S}/audience`, { category, audience })).data.count;
  },
  async preview(id: string): Promise<{ subject: string; html: string; text: string; from_email: string }> {
    return (await apiClient.get(`${S}/campaigns/${id}/preview`)).data;
  },
  async test(id: string, emails?: string[]): Promise<{ email: string; ok: boolean; error: string }[]> {
    return (await apiClient.post(`${S}/campaigns/${id}/test`, emails?.length ? { emails } : {})).data.results;
  },
  /** sendAt: ISO string with time zone, or null for "now". */
  async schedule(id: string, sendAt: string | null): Promise<Campaign & { audience_count: number }> {
    return (await apiClient.post(`${S}/campaigns/${id}/schedule`, { send_at: sendAt })).data;
  },
  async cancel(id: string): Promise<Campaign> {
    return (await apiClient.post<Campaign>(`${S}/campaigns/${id}/cancel`)).data;
  },
};
