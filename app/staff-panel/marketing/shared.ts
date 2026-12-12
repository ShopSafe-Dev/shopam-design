import type { CampaignStatus } from '@/lib/api/marketing';

export const CAMPAIGN_TONE: Record<CampaignStatus, 'green' | 'amber' | 'red' | 'blue' | 'slate'> = {
  draft: 'slate',
  scheduled: 'blue',
  preparing: 'blue',
  sending: 'amber',
  paused: 'amber',
  sent: 'green',
  cancelled: 'red',
};

export const pct = (v: number | null | undefined) => (v == null ? '-' : `${v.toFixed(1)}%`);
