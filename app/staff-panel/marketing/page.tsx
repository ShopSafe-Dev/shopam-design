'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Plus } from 'lucide-react';
import { marketingStaffApi, type Campaign, type MarketingOverview } from '@/lib/api/marketing';
import { Badge, Card, Empty, ErrorBox, PageHeader, Spinner, btn, errMsg, fmtDate } from '../ui';
import { CAMPAIGN_TONE, pct } from './shared';

export default function StaffMarketingPage() {
  const router = useRouter();
  const [overview, setOverview] = useState<MarketingOverview | null>(null);
  const [rows, setRows] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [o, list] = await Promise.all([marketingStaffApi.overview(), marketingStaffApi.list()]);
      setOverview(o);
      setRows(list);
    } catch (err) {
      setError(errMsg(err, 'Could not load marketing.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async () => {
    setCreating(true);
    try {
      const c = await marketingStaffApi.create({
        name: 'Untitled campaign',
        category: 'deals',
        audience: { roles: 'all', active_days: null },
      });
      router.push(`/staff-panel/marketing/${c.id}`);
    } catch (err) {
      setError(errMsg(err, 'Could not create a campaign.'));
      setCreating(false);
    }
  };

  const q = overview?.quota;

  return (
    <>
      <PageHeader
        title="Marketing"
        subtitle="Emails only go to people who opted in to that category. Order, payment and security emails are separate."
        action={
          <button onClick={create} disabled={creating} className={btn.primary}>
            <Plus size={16} /> New campaign
          </button>
        }
      />

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : (
        <>
          {overview?.setup_problem && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <span>Campaigns cannot be sent yet: {overview.setup_problem}</span>
            </div>
          )}

          {overview && (
            <div className="mb-5 grid gap-3 lg:grid-cols-3">
              <Card className="p-4 lg:col-span-2">
                <p className="mb-2 text-xs font-semibold text-slate-500">
                  Opted in (of {overview.verified_users.toLocaleString()} verified users)
                </p>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500">
                      <th className="py-1 font-semibold">Category</th>
                      <th className="py-1 text-right font-semibold">Customers</th>
                      <th className="py-1 text-right font-semibold">Vendors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.categories.map((c) => (
                      <tr key={c.key} className="border-t border-slate-100">
                        <td className="py-1.5 font-medium text-ink">{c.label}</td>
                        <td className="py-1.5 text-right">{c.vendor_only ? '-' : c.customers.toLocaleString()}</td>
                        <td className="py-1.5 text-right">{c.vendors.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
              <Card className="space-y-2 p-4 text-sm">
                <p className="text-xs font-semibold text-slate-500">Sending</p>
                <p>
                  <span className="text-slate-500">From:</span> <span className="font-medium text-ink">{overview.from_email}</span>
                </p>
                <p>
                  <span className="text-slate-500">SES last 24 h:</span>{' '}
                  <span className="font-medium text-ink">
                    {q && q.sent_24h != null && q.max_24h != null
                      ? `${q.sent_24h.toLocaleString()} of ${q.max_24h.toLocaleString()}`
                      : 'unknown'}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Campaigns pause at {Math.round(overview.quota_share * 100)}% of the daily quota so order and security
                  emails always go out. Speed: {overview.send_rate} emails a second.
                </p>
                <p>
                  <span className="text-slate-500">Never emailed again:</span>{' '}
                  <span className="font-medium text-ink">
                    {(overview.suppressed.bounce || 0).toLocaleString()} bounced, {(overview.suppressed.complaint || 0).toLocaleString()} spam
                    complaints
                  </span>
                </p>
              </Card>
            </div>
          )}

          <Card className="overflow-x-auto">
            {rows.length === 0 ? (
              <Empty text="No campaigns yet." />
            ) : (
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                    <th className="px-4 py-2.5 font-semibold">Campaign</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">When</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Sent</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Opened</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Clicked</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Unsubscribed</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <Link href={`/staff-panel/marketing/${c.id}`} className="font-semibold text-ink hover:underline">
                          {c.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {c.category_label}
                          {c.subject ? ` · ${c.subject}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={CAMPAIGN_TONE[c.status]}>{c.status}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {fmtDate(c.finished_at || c.started_at || c.scheduled_at || c.created_at)}
                      </td>
                      <td className="px-4 py-2.5 text-right">{c.sent_count.toLocaleString()}</td>
                      <td className="px-4 py-2.5 text-right">{pct(c.rates.opened)}</td>
                      <td className="px-4 py-2.5 text-right">{pct(c.rates.clicked)}</td>
                      <td className="px-4 py-2.5 text-right">{pct(c.rates.unsubscribed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </>
  );
}
