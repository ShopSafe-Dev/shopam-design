'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import AuthShell from '@/app/components/auth/AuthShell';
import EmailPreferences from '@/app/components/EmailPreferences';
import { marketingApi, type EmailPrefs } from '@/lib/api/marketing';

/**
 * Opened from the footer of a marketing email. Works without signing in: the signed token in the link
 * can only change that person's marketing email choices.
 *   ?t=...&unsubscribe=1  -> unsubscribes from the email's category on arrival, then shows every switch
 *   ?t=...                -> just shows the switches
 */
function PreferencesInner() {
  const params = useSearchParams();
  const token = params.get('t') || '';
  const wantsUnsubscribe = params.get('unsubscribe') === '1';

  const [prefs, setPrefs] = useState<EmailPrefs | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) {
      setError('This link is incomplete. Open it again from the email.');
      return;
    }
    (wantsUnsubscribe ? marketingApi.unsubscribe(token) : marketingApi.byToken(token))
      .then((p) => {
        setPrefs(p);
        if (wantsUnsubscribe) setNotice(`You have been unsubscribed from ${p.unsubscribed_from || 'these emails'}.`);
      })
      .catch(() => setError('This link is not valid or has been changed. Sign in and open Settings to manage your emails.'));
  }, [token, wantsUnsubscribe]);

  const unsubscribeAll = async () => {
    setBusy(true);
    setError('');
    try {
      const p = await marketingApi.unsubscribe(token, true);
      setPrefs(p);
      setNotice('You have been unsubscribed from all marketing emails.');
    } catch {
      setError('Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const anyOn = prefs?.categories.some((c) => c.on);

  return (
    <AuthShell
      title="Email preferences"
      subtitle={prefs?.email ? <>For <span className="font-semibold text-ink">{prefs.email}</span></> : undefined}
      footer={
        <Link href="/" className="font-semibold text-[#FA3728] hover:underline">
          Go to ShopSafeNG
        </Link>
      }
    >
      {notice && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{notice} It can take up to a day for emails already on their way.</span>
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{error}</div>
      )}

      {!prefs && !error ? (
        <div className="flex justify-center py-10">
          <Loader2 className="animate-spin text-[#FA3728]" size={26} />
        </div>
      ) : prefs ? (
        <>
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <EmailPreferences token={token} initial={prefs} onChange={setPrefs} />
          </div>
          {anyOn && (
            <button
              type="button"
              onClick={unsubscribeAll}
              disabled={busy}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-ink transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              {busy && <Loader2 size={16} className="animate-spin" />} Unsubscribe from all marketing emails
            </button>
          )}
        </>
      ) : null}
    </AuthShell>
  );
}

export default function EmailPreferencesPage() {
  return (
    <Suspense fallback={null}>
      <PreferencesInner />
    </Suspense>
  );
}
