'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Send, Trash2 } from 'lucide-react';
import {
  marketingStaffApi,
  type Audience,
  type Campaign,
  type CampaignInput,
  type MarketingOverview,
} from '@/lib/api/marketing';
import { Badge, Card, ErrorBox, Spinner, btn, errMsg, fmtDate, inputCls } from '../../ui';
import { CAMPAIGN_TONE, pct } from '../shared';

const FIELDS: (keyof CampaignInput)[] = [
  'name', 'category', 'audience', 'subject', 'preheader', 'heading', 'body', 'image_url', 'button_label', 'button_url',
];
const LIVE = new Set(['preparing', 'sending', 'paused']);

function pick(c: Campaign): CampaignInput {
  return {
    name: c.name,
    category: c.category,
    audience: { roles: c.audience?.roles ?? 'all', active_days: c.audience?.active_days ?? null },
    subject: c.subject,
    preheader: c.preheader,
    heading: c.heading,
    body: c.body,
    image_url: c.image_url,
    button_label: c.button_label,
    button_url: c.button_url,
  };
}

/** datetime-local value (browser time) -> ISO with offset */
function localToIso(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <span className="mb-1 block text-xs font-semibold text-slate-600">
      {children}
      {hint && <span className="ml-1 font-normal text-slate-400">{hint}</span>}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card className="p-3.5">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-bold text-ink">{typeof value === 'number' ? value.toLocaleString() : value}</p>
      {sub && <p className="text-[11px] text-slate-500">{sub}</p>}
    </Card>
  );
}

export default function CampaignEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [form, setForm] = useState<CampaignInput | null>(null);
  const [overview, setOverview] = useState<MarketingOverview | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'test' | 'schedule' | 'cancel' | 'delete'>('');

  const [reach, setReach] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ subject: string; html: string; from_email: string } | null>(null);
  const [testTo, setTestTo] = useState('');
  const [sendAt, setSendAt] = useState('');
  const [confirming, setConfirming] = useState<'' | 'now' | 'later'>('');

  const dirty = useMemo(
    () => !!campaign && !!form && FIELDS.some((f) => JSON.stringify(form[f]) !== JSON.stringify(pick(campaign)[f])),
    [campaign, form],
  );

  const loadPreview = useCallback(async () => {
    try {
      setPreview(await marketingStaffApi.preview(id));
    } catch {
      setPreview(null);
    }
  }, [id]);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [c, o] = await Promise.all([marketingStaffApi.get(id), marketingStaffApi.overview()]);
      setCampaign(c);
      setForm(pick(c));
      setOverview(o);
      void loadPreview();
    } catch (err) {
      setLoadError(errMsg(err, 'Could not load this campaign.'));
    }
  }, [id, loadPreview]);

  useEffect(() => {
    void load();
  }, [load]);

  // Live stats while sending.
  useEffect(() => {
    if (!campaign || !LIVE.has(campaign.status)) return;
    const t = setInterval(async () => {
      try {
        setCampaign(await marketingStaffApi.get(id));
      } catch {
        /* keep the last numbers */
      }
    }, 15000);
    return () => clearInterval(t);
  }, [campaign, id]);

  // Audience size as the category / audience changes.
  const reachKey = form ? `${form.category}|${form.audience.roles}|${form.audience.active_days ?? ''}` : '';
  const reachTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!form || !campaign?.editable) return;
    clearTimeout(reachTimer.current);
    reachTimer.current = setTimeout(async () => {
      try {
        setReach(await marketingStaffApi.audienceCount(form.category, form.audience));
      } catch {
        setReach(null);
      }
    }, 300);
    return () => clearTimeout(reachTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reachKey, campaign?.editable]);

  if (loadError) return <ErrorBox message={loadError} onRetry={load} />;
  if (!campaign || !form) return <Spinner />;

  const set = <K extends keyof CampaignInput>(k: K, v: CampaignInput[K]) => setForm({ ...form, [k]: v });
  const setAudience = (a: Partial<Audience>) => set('audience', { ...form.audience, ...a });
  const vendorOnly = overview?.categories.find((c) => c.key === form.category)?.vendor_only ?? false;
  const editable = campaign.editable;

  const run = async (kind: NonNullable<typeof busy>, fn: () => Promise<void>) => {
    setBusy(kind);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy('');
    }
  };

  const save = () =>
    run('save', async () => {
      const c = await marketingStaffApi.update(id, form);
      setCampaign(c);
      setForm(pick(c));
      await loadPreview();
      setNotice('Saved.');
    });

  const saveFirst = async () => {
    if (!dirty) return;
    const c = await marketingStaffApi.update(id, form);
    setCampaign(c);
    setForm(pick(c));
    await loadPreview();
  };

  const sendTest = () =>
    run('test', async () => {
      await saveFirst();
      const emails = testTo.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
      const results = await marketingStaffApi.test(id, emails);
      const failed = results.filter((r) => !r.ok);
      if (failed.length) setError(failed.map((r) => `${r.email}: ${r.error}`).join(' '));
      else setNotice(`Test sent to ${results.map((r) => r.email).join(', ')}.`);
    });

  const schedule = (when: 'now' | 'later') => {
    const iso = when === 'later' ? localToIso(sendAt) : null;
    if (when === 'later' && !iso) {
      setError('Pick a date and time.');
      return;
    }
    return run('schedule', async () => {
      await saveFirst();
      const c = await marketingStaffApi.schedule(id, iso);
      setCampaign(c);
      setForm(pick(c));
      setConfirming('');
      setNotice(
        when === 'now'
          ? `Sending to ${c.audience_count.toLocaleString()} people. It starts within a minute.`
          : `Scheduled for ${fmtDate(c.scheduled_at)} (${c.audience_count.toLocaleString()} people right now).`,
      );
    });
  };

  const cancel = () =>
    run('cancel', async () => {
      const c = await marketingStaffApi.cancel(id);
      setCampaign(c);
      setForm(pick(c));
      setNotice(c.status === 'draft' ? 'Unscheduled. It is a draft again.' : 'Stopped. Nobody else will get it.');
    });

  const remove = () =>
    run('delete', async () => {
      await marketingStaffApi.remove(id);
      router.push('/staff-panel/marketing');
    });

  const started = !editable;

  return (
    <>
      <Link href="/staff-panel/marketing" className="mb-3 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-ink">
        <ArrowLeft size={15} /> Marketing
      </Link>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-ink">{campaign.name}</h1>
        <Badge tone={CAMPAIGN_TONE[campaign.status]}>{campaign.status}</Badge>
        {campaign.status === 'scheduled' && <span className="text-sm text-slate-600">for {fmtDate(campaign.scheduled_at)}</span>}
        {campaign.status_note && <span className="text-sm text-amber-700">{campaign.status_note}</span>}
      </div>

      {error && <div className="mb-3"><ErrorBox message={error} /></div>}
      {notice && (
        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</div>
      )}

      {started && (
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
          <Stat label="Recipients" value={campaign.recipients_total} />
          <Stat label="Sent" value={campaign.sent_count} sub={campaign.failed_count ? `${campaign.failed_count} failed` : undefined} />
          <Stat label="Delivered" value={pct(campaign.rates.delivered)} sub={`${campaign.delivered_count.toLocaleString()}`} />
          <Stat label="Opened" value={pct(campaign.rates.opened)} sub={`${campaign.opened_count.toLocaleString()} (approximate)`} />
          <Stat label="Clicked" value={pct(campaign.rates.clicked)} sub={`${campaign.clicked_count.toLocaleString()}`} />
          <Stat label="Unsubscribed" value={pct(campaign.rates.unsubscribed)} sub={`${campaign.unsubscribed_count.toLocaleString()}`} />
          <Stat label="Bounced" value={pct(campaign.rates.bounced)} sub={`${campaign.bounced_count.toLocaleString()}`} />
          <Stat
            label="Spam complaints"
            value={pct(campaign.rates.complained)}
            sub={campaign.skipped_count ? `${campaign.complained_count} · ${campaign.skipped_count} skipped` : `${campaign.complained_count}`}
          />
        </div>
      )}

      {started && campaign.links && campaign.links.length > 0 && (
        <Card className="mb-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-4 py-2 font-semibold">Link</th>
                <th className="px-4 py-2 text-right font-semibold">Clicks</th>
              </tr>
            </thead>
            <tbody>
              {campaign.links.map((l) => (
                <tr key={l.url} className="border-b border-slate-50 last:border-0">
                  <td className="max-w-0 truncate px-4 py-2 text-slate-700">{l.url}</td>
                  <td className="px-4 py-2 text-right font-semibold">{l.clicks.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Form */}
        <Card className="space-y-4 p-4">
          <fieldset disabled={!editable || !!busy} className="space-y-4">
            <label className="block">
              <Label hint="(only staff see this)">Campaign name</Label>
              <input className={inputCls} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={120} />
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <Label>Category</Label>
                <select
                  className={inputCls}
                  value={form.category}
                  onChange={(e) => {
                    const vOnly = overview?.categories.find((c) => c.key === e.target.value)?.vendor_only;
                    setForm({ ...form, category: e.target.value, audience: vOnly ? { ...form.audience, roles: 'vendors' } : form.audience });
                  }}
                >
                  {(overview?.categories ?? []).map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <Label>Send to</Label>
                <select
                  className={inputCls}
                  value={form.audience.roles}
                  disabled={vendorOnly}
                  onChange={(e) => setAudience({ roles: e.target.value as Audience['roles'] })}
                >
                  <option value="all">Everyone</option>
                  <option value="customers">Customers only</option>
                  <option value="vendors">Vendors only</option>
                </select>
              </label>
              <label className="block">
                <Label hint="(days, optional)">Active within</Label>
                <input
                  className={inputCls}
                  type="number"
                  min={1}
                  max={3650}
                  placeholder="Any time"
                  value={form.audience.active_days ?? ''}
                  onChange={(e) => setAudience({ active_days: e.target.value ? Number(e.target.value) : null })}
                />
              </label>
            </div>
            {editable && (
              <p className="-mt-2 text-xs text-slate-600">
                {reach == null ? 'Counting…' : <><b className="text-ink">{reach.toLocaleString()}</b> people opted in to this category match right now.</>}
              </p>
            )}

            <label className="block">
              <Label hint="({first_name} works here)">Subject</Label>
              <input className={inputCls} value={form.subject} onChange={(e) => set('subject', e.target.value)} maxLength={150} />
            </label>
            <label className="block">
              <Label hint="(grey text after the subject in the inbox)">Preview text</Label>
              <input className={inputCls} value={form.preheader} onChange={(e) => set('preheader', e.target.value)} maxLength={150} />
            </label>
            <label className="block">
              <Label>Heading</Label>
              <input className={inputCls} value={form.heading} onChange={(e) => set('heading', e.target.value)} maxLength={150} />
            </label>
            <label className="block">
              <Label hint="(blank line = new paragraph; links become clickable; {first_name} works)">Message</Label>
              <textarea className={`${inputCls} min-h-[180px]`} value={form.body} onChange={(e) => set('body', e.target.value)} />
            </label>
            <label className="block">
              <Label hint="(optional, https://, about 1200 px wide)">Image link</Label>
              <input className={inputCls} value={form.image_url} onChange={(e) => set('image_url', e.target.value)} placeholder="https://" />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <Label hint="(optional)">Button text</Label>
                <input className={inputCls} value={form.button_label} onChange={(e) => set('button_label', e.target.value)} maxLength={40} />
              </label>
              <label className="block sm:col-span-2">
                <Label>Button link</Label>
                <input className={inputCls} value={form.button_url} onChange={(e) => set('button_url', e.target.value)} placeholder="https://www.shopsafeng.com/..." />
              </label>
            </div>
          </fieldset>

          {editable && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <button onClick={save} disabled={!dirty || !!busy} className={btn.dark}>
                {busy === 'save' && <Loader2 size={15} className="animate-spin" />} {dirty ? 'Save' : 'Saved'}
              </button>
              {campaign.status === 'draft' && !campaign.recipients_total && (
                <button onClick={remove} disabled={!!busy} className={btn.ghost}>
                  <Trash2 size={15} /> Delete
                </button>
              )}
            </div>
          )}
        </Card>

        {/* Preview + actions */}
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3 text-sm">
              <p className="text-xs text-slate-500">From {preview?.from_email || '-'}</p>
              <p className="font-semibold text-ink">{preview?.subject || '(no subject yet)'}</p>
              {dirty && <p className="mt-1 text-xs text-amber-700">Unsaved changes: save to update the preview.</p>}
            </div>
            {preview ? (
              <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[560px] w-full bg-[#f4f5f7]" />
            ) : (
              <p className="px-4 py-10 text-center text-sm text-slate-500">No preview yet.</p>
            )}
          </Card>

          {editable && (
            <Card className="space-y-3 p-4">
              <p className="text-sm font-bold text-ink">Test</p>
              <div className="flex flex-wrap gap-2">
                <input
                  className={`${inputCls} flex-1`}
                  value={testTo}
                  onChange={(e) => setTestTo(e.target.value)}
                  placeholder="Your own email if empty (up to 5, comma separated)"
                />
                <button onClick={sendTest} disabled={!!busy} className={btn.ghost}>
                  {busy === 'test' ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send test
                </button>
              </div>
              <p className="text-xs text-slate-500">Tests are marked [TEST] and do not count in the stats.</p>
            </Card>
          )}

          {editable && (
            <Card className="space-y-3 p-4">
              <p className="text-sm font-bold text-ink">Send</p>
              {campaign.status === 'scheduled' ? (
                <button onClick={cancel} disabled={!!busy} className={btn.ghost}>
                  {busy === 'cancel' && <Loader2 size={15} className="animate-spin" />} Unschedule
                </button>
              ) : confirming ? (
                <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                  <p>
                    {confirming === 'now' ? 'Send now' : `Schedule for ${sendAt ? new Date(sendAt).toLocaleString() : '-'}`} to about{' '}
                    <b>{reach?.toLocaleString() ?? '?'}</b> people? Emails cannot be recalled once sent.
                  </p>
                  <div className="flex gap-2">
                    <button onClick={() => schedule(confirming)} disabled={!!busy} className={btn.primary}>
                      {busy === 'schedule' && <Loader2 size={15} className="animate-spin" />} Yes, {confirming === 'now' ? 'send' : 'schedule'}
                    </button>
                    <button onClick={() => setConfirming('')} disabled={!!busy} className={btn.ghost}>Back</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => setConfirming('now')} disabled={!!busy || !reach} className={btn.primary}>
                    Send now
                  </button>
                  <span className="text-xs text-slate-500">or</span>
                  <input type="datetime-local" className={`${inputCls} !w-auto`} value={sendAt} onChange={(e) => setSendAt(e.target.value)} />
                  <button onClick={() => setConfirming('later')} disabled={!!busy || !sendAt || !reach} className={btn.ghost}>
                    Schedule
                  </button>
                </div>
              )}
            </Card>
          )}

          {LIVE.has(campaign.status) && (
            <Card className="space-y-2 p-4">
              <p className="text-sm text-slate-700">
                Sending. Numbers refresh every 15 seconds. Opens are approximate: some mail apps load images for privacy.
              </p>
              <button onClick={cancel} disabled={!!busy} className={btn.danger}>
                {busy === 'cancel' && <Loader2 size={15} className="animate-spin" />} Stop sending
              </button>
            </Card>
          )}

          {!editable && !LIVE.has(campaign.status) && (
            <p className="text-xs text-slate-500">
              Started {fmtDate(campaign.started_at)} · finished {fmtDate(campaign.finished_at)} · by {campaign.created_by_email || '-'}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
