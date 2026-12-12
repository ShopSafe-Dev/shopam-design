'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Switch from '@/app/components/ui/Switch';
import { marketingApi, type EmailPrefs } from '@/lib/api/marketing';

/**
 * Marketing email switches (deals, shops you follow ...). Saves each switch as it is flipped.
 * With `token` it works from an email link without signing in; otherwise it uses the signed-in user.
 * Order, payment, security and support emails are not listed: they cannot be switched off.
 */
export default function EmailPreferences({
  token,
  initial,
  onChange,
}: {
  token?: string;
  initial?: EmailPrefs | null;
  onChange?: (p: EmailPrefs) => void;
}) {
  const [prefs, setPrefs] = useState<EmailPrefs | null>(initial ?? null);
  const [loading, setLoading] = useState(!initial);
  const [saving, setSaving] = useState<string>('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initial) {
      setPrefs(initial);
      setLoading(false);
      return;
    }
    let live = true;
    (token ? marketingApi.byToken(token) : marketingApi.mine())
      .then((p) => live && setPrefs(p))
      .catch(() => live && setError('Could not load your email choices.'))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [token, initial]);

  const flip = async (key: string, on: boolean) => {
    if (!prefs || saving) return;
    setError('');
    setSaving(key);
    // Optimistic: show the change at once, roll back if the server refuses.
    const before = prefs;
    setPrefs({ ...prefs, categories: prefs.categories.map((c) => (c.key === key ? { ...c, on } : c)) });
    try {
      const next = token ? await marketingApi.saveByToken(token, { [key]: on }) : await marketingApi.saveMine({ [key]: on });
      setPrefs(next);
      onChange?.(next);
    } catch {
      setPrefs(before);
      setError('Could not save. Please try again.');
    } finally {
      setSaving('');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="animate-spin text-slate-400" size={20} />
      </div>
    );
  }
  if (!prefs) {
    return <p className="px-4 py-4 text-sm text-red-600">{error || 'Could not load your email choices.'}</p>;
  }

  return (
    <div>
      {prefs.blocked === 'bounce' && (
        <p className="mx-4 mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Emails to your address have been bouncing, so we have stopped sending marketing emails to it.
        </p>
      )}
      {prefs.categories.map((c) => (
        <div key={c.key} className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-2.5 last:border-0">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{c.label}</p>
            <p className="mt-0.5 text-xs text-slate-600">{c.description}</p>
          </div>
          <div className="flex items-center gap-1">
            {saving === c.key && <Loader2 size={14} className="animate-spin text-slate-400" />}
            <Switch checked={c.on} onChange={() => flip(c.key, !c.on)} label={c.label} />
          </div>
        </div>
      ))}
      {error && <p className="px-4 py-2 text-xs font-medium text-red-600">{error}</p>}
      <p className="px-4 pb-3 pt-2 text-[11px] text-slate-500">
        Emails about your orders, payments, account security and support tickets are always sent.
      </p>
    </div>
  );
}
