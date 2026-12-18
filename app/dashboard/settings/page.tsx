'use client';

import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Banknote, Bell, Clock, FileText, Loader2, Lock, LogOut, Mail, Phone, ShieldCheck, Store } from 'lucide-react';
import { apiClient, authService } from '@/lib/api';
import type { Bank, BankDetails, BankLookup, VerificationInfo } from '@/lib/api';
import { useVendorProfile } from '@/lib/vendor/useVendorProfile';
import Field from '../components/Field';
import LocationSection from './LocationSection';
import EmailPreferences from '@/app/components/EmailPreferences';
import BankPicker from '@/app/components/bank/BankPicker';
import PingSettings from '@/app/components/PingSettings';
import ChangePasswordModal from '@/app/components/auth/ChangePasswordModal';

const MAX_DOC_BYTES = 10 * 1024 * 1024;

type Kind = 'cac' | 'tin' | 'address';
type State = 'open' | 'pending' | 'verified';

function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (typeof data === 'string' && data && data.length < 300) return data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    for (const k of ['message', 'detail', 'error']) if (typeof d[k] === 'string') return d[k] as string;
    const flat = Object.values(d).flat().filter((v) => typeof v === 'string');
    if (flat.length) return flat.join(' ');
  }
  return fallback;
}

function SectionTitle({ icon: Icon, title, note }: { icon: typeof Store; title: string; note?: string }) {
  return (
    <div className="border-b border-slate-100 px-4 py-3">
      <div className="flex items-center gap-2">
        <Icon size={16} className="text-ink" />
        <h3 className="text-sm font-bold text-ink">{title}</h3>
      </div>
      {note && <p className="mt-1 text-xs text-slate-600">{note}</p>}
    </div>
  );
}

function StatusBadge({ state }: { state: State | 'locked' }) {
  if (state === 'verified')
    return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700"><BadgeCheck size={12} /> Verified</span>;
  if (state === 'pending')
    return <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700"><Clock size={12} /> Pending review</span>;
  if (state === 'locked')
    return <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600"><Lock size={12} /> Locked</span>;
  return null;
}

/** A read-only detail: set once, only staff can change it. */
function LockedRow({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-4 py-3.5 last:border-0">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className="mt-0.5 break-words text-sm font-semibold text-ink">{value || 'Not set'}</p>
        <p className="mt-1 text-[11px] text-slate-500">{hint}</p>
      </div>
      <StatusBadge state="locked" />
    </div>
  );
}

/** No phone yet (older accounts): the vendor adds it once; after that only staff can change it. */
function AddPhoneRow({ onSaved }: { onSaved: () => void }) {
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const digits = phone.replace(/\D/g, '');
  const valid = digits.length >= 10 && digits.length <= 14;

  const save = async () => {
    if (!valid) {
      setErr('Enter a valid phone number, e.g. 0803 123 4567.');
      return;
    }
    setSaving(true);
    setErr('');
    try {
      await authService.updateProfile({ phone: phone.trim() });
      onSaved();
    } catch (e) {
      const data = (e as { response?: { data?: Record<string, unknown> } })?.response?.data;
      const first = data && (Object.values(data)[0] as unknown);
      setErr(Array.isArray(first) ? String(first[0]) : typeof first === 'string' ? first : 'Could not save your phone number. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-b border-slate-100 px-4 py-3.5 last:border-0">
      <label htmlFor="vendor-phone" className="text-xs font-semibold text-slate-500">
        Phone number
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="vendor-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value.slice(0, 20))}
          placeholder="0803 123 4567"
          className="min-w-0 flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-base text-ink outline-none focus:border-ink sm:text-sm"
        />
        <button
          type="button"
          onClick={save}
          disabled={saving || !phone.trim()}
          className="shrink-0 rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">Our team uses it to reach you about orders. After saving, contact support to change it.</p>
      {err && <p className="mt-1 text-[12px] font-medium text-red-600">{err}</p>}
    </div>
  );
}

function VerifyRow({
  kind,
  label,
  initial,
  verified,
  info,
  textarea,
  withDocument,
  inputMode,
}: {
  kind: Kind;
  label: string;
  initial: string;
  verified: boolean;
  info?: VerificationInfo;
  textarea?: boolean;
  withDocument?: boolean;
  inputMode?: 'text' | 'numeric';
}) {
  const [value, setValue] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Server state wins. Pending and approved lock the section; rejected and missing stay editable.
  const server = (info?.status ?? '').toLowerCase();
  const state: State =
    verified || server === 'approved' || server === 'verified'
      ? 'verified'
      : submitted || server === 'pending'
        ? 'pending'
        : 'open';
  const rejected = server === 'rejected';
  const locked = state !== 'open';

  // Live updates: a rejection or revocation pushed by staff must reopen the section, and approved or
  // staff-edited values must replace what is shown.
  useEffect(() => {
    if (server === 'rejected') setSubmitted(false);
  }, [server]);
  useEffect(() => {
    if (locked) setValue(initial);
  }, [initial, locked]);

  const pick = (f: File | undefined) => {
    setError('');
    if (!f) return;
    if (f.size > MAX_DOC_BYTES) return setError('That file is over 10 MB.');
    setFile(f);
  };

  const submit = async () => {
    setError('');
    setNote('');
    const v = value.trim();
    if (!v) return setError(`Enter your ${label.toLowerCase()}.`);
    setBusy(true);
    try {
      // Details and document go in ONE request: the server only records the submission if the document
      // stored successfully, so a failed upload never leaves a "pending" verification without its file.
      const form = new FormData();
      form.append('verification_type', kind);
      form.append(kind === 'cac' ? 'cac_number' : kind === 'tin' ? 'tin_number' : 'address', v);
      if (withDocument && file) form.append('files', file);
      await apiClient.post('/api/accounts/submit-verification', form);
      setSubmitted(true); // the server locks this section as soon as the submit succeeds
      setFile(null);
    } catch (err) {
      const msg = apiError(err, 'Could not submit. Try again.');
      setError(msg);
      if (/pending|locked|already|approved|verified/i.test(msg)) setSubmitted(true);
    } finally {
      setBusy(false);
    }
  };

  if (locked) {
    return (
      <div className="border-b border-slate-100 px-4 py-3.5 last:border-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-0.5 break-words text-sm font-semibold text-ink">{value}</p>
            <p className="mt-1 text-[11px] text-slate-500">Submitted details can only be changed by ShopSafeNG staff.</p>
          </div>
          <StatusBadge state={state} />
        </div>
        {note && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{note}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3 border-b border-slate-100 px-4 py-4 last:border-0">
      {rejected && info?.revoked && (
        <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Verification revoked{info.revoke_basis === 'vendor_request' ? ' at your request' : info.revoke_basis === 'disciplinary' ? ' (disciplinary action)' : info.revoke_basis === 'investigation' ? ' (investigation)' : ''}{info.reason ? `: ${info.reason}` : '.'}{' '}
          {info.reverify_by ? `Submit it again by ${new Date(info.reverify_by).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} or you will be locked out of sign-in.` : 'Submit it again.'}
        </p>
      )}
      {rejected && !info?.revoked && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          Rejected{info?.reason ? `: ${info.reason}` : '.'} Correct it and submit again.
        </p>
      )}
      <Field label={label} value={value} onChange={setValue} textarea={textarea} rows={2} inputMode={inputMode} />
      {withDocument && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-200 px-3 py-2.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-ink"
          >
            <FileText size={13} /> {file ? 'Replace document' : kind === 'tin' ? 'Upload Tax ID certificate' : 'Upload CAC certificate'}
          </button>
          <span className="min-w-0 flex-1 truncate text-xs text-slate-600">
            {file ? file.name : 'Optional. PDF, PNG or JPG, up to 10 MB. We only ask for it through support if we need it.'}
          </span>
          <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-slate-500">You can submit this once. After that only staff can change it.</p>
        <button
          onClick={submit}
          disabled={busy}
          className="flex shrink-0 items-center gap-2 rounded-full bg-[#FA3728] px-5 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#E31B23] disabled:opacity-60"
        >
          {busy && <Loader2 size={14} className="animate-spin" />} Submit
        </button>
      </div>
    </div>
  );
}

function BankSection({ bank, info, onChanged }: { bank: BankDetails | null; info?: VerificationInfo; onChanged: () => void }) {
  const [editing, setEditing] = useState(!bank);
  const [bankSel, setBankSel] = useState<Bank | null>(null);
  const [number, setNumber] = useState('');
  const [lookup, setLookup] = useState<BankLookup | null>(null);
  const [mine, setMine] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const code = bankSel?.code ?? '';
  const needPassword = !!bank && (bank.bank_identity_status === 'verified');
  const revoked = !!info?.revoked && !bank;

  const reset = () => {
    setLookup(null);
    setMine(false);
    setError('');
  };

  const find = async () => {
    reset();
    if (!code) return setError('Choose your bank.');
    if (!/^\d{10}$/.test(number)) return setError('Enter the 10-digit account number.');
    setBusy(true);
    try {
      setLookup(await authService.resolveBankAccount(number, code));
    } catch (e) {
      setError(apiError(e, 'Could not look up that account.'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!lookup) return;
    setError('');
    setBusy(true);
    try {
      await authService.confirmBankAccount(lookup.account_number, lookup.bank_code, needPassword ? password : undefined);
      setEditing(false);
      setPassword('');
      reset();
      onChanged();
    } catch (e) {
      setError(apiError(e, 'Could not save the account.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="bank" className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <SectionTitle icon={Banknote} title="Payout account" note="Where your earnings are sent. We look up the account name so you can confirm it is yours." />
      {revoked && (
        <p role="alert" className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Your payout account verification was revoked{info?.reason ? `: ${info.reason}` : '.'}{' '}
          {info?.reverify_by ? `Verify an account by ${new Date(info.reverify_by).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}.` : ''}
        </p>
      )}
      {bank && !editing ? (
        <div className="flex items-start justify-between gap-4 px-4 py-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{bank.account_name}</p>
            <p className="mt-0.5 text-xs text-slate-600">{bank.bank_name} • ••••{bank.account_number.slice(-4)}</p>
            <div className="mt-2"><StatusBadge state={bank.bank_identity_status === 'verified' ? 'verified' : 'pending'} /></div>
          </div>
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 rounded-full border border-slate-200 px-3.5 py-2 text-[13px] font-semibold text-ink hover:border-ink">Change</button>
        </div>
      ) : (
        <div className="space-y-3 px-4 py-4">
          <BankPicker value={bankSel} onChange={(b) => { setBankSel(b); reset(); }} />
          <Field label="Account number" value={number} onChange={(v) => { setNumber(v.replace(/\D/g, '').slice(0, 10)); reset(); }} inputMode="numeric" />
          {!lookup && (
            <button type="button" onClick={find} disabled={busy} className="flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[13px] font-bold text-white disabled:opacity-60">
              {busy && <Loader2 size={14} className="animate-spin" />} Find account name
            </button>
          )}
          {lookup && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Account name</p>
                <p className="text-base font-black text-ink">{lookup.account_name}</p>
                <p className="text-xs text-slate-600">{lookup.bank_name} • {lookup.account_number}</p>
              </div>
              {!lookup.name_matches_profile && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">This name does not look like your name or business name. Only continue if the account is really yours.</p>
              )}
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="mt-0.5" />
                This is my account and the name is correct.
              </label>
              {needPassword && <Field label="Your password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />}
              <div className="flex gap-2">
                <button type="button" onClick={confirm} disabled={!mine || busy || (needPassword && !password)} className="flex items-center gap-2 rounded-full bg-[#FA3728] px-5 py-2.5 text-[13px] font-bold text-white disabled:opacity-60">
                  {busy && <Loader2 size={14} className="animate-spin" />} Confirm and save
                </button>
                <button type="button" onClick={reset} className="rounded-full border border-slate-200 px-4 py-2.5 text-[13px] font-semibold text-ink">Not mine</button>
              </div>
            </div>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>}
          {bank && (
            <button type="button" onClick={() => { setEditing(false); reset(); }} className="text-xs font-semibold text-slate-500 underline">Cancel</button>
          )}
        </div>
      )}
    </section>
  );
}

export default function SettingsPage() {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { vendor, loading, error, reload } = useVendorProfile();

  // Links like /dashboard/settings#bank (Get set up, emails) land on the right section once it has loaded.
  useEffect(() => {
    if (loading || typeof window === 'undefined' || !window.location.hash) return;
    const el = document.getElementById(window.location.hash.slice(1));
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [loading]);

  const signOut = () => {
    authService.logout().finally(() => {
      window.location.href = '/auth/signin';
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black tracking-tight text-ink">Settings</h2>
        <p className="mt-1 text-sm text-slate-600">Your business details and account security.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-slate-400" /></div>
      ) : error || !vendor ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {error || 'Could not load your business profile.'}
          <button onClick={reload} className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-red-600 ring-1 ring-red-200">Retry</button>
        </div>
      ) : (
        <>
          {/* Logo */}
          {/* Logo and banner are changed on the Profile page, right on the shop header. */}

          {/* Shop location (city filter + near me) */}
          <LocationSection />

          {/* Business identity (locked) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <SectionTitle icon={Store} title="Business identity" note="Set at signup. Only ShopSafeNG staff can change these." />
            <LockedRow label="Business name" value={vendor.name} hint="Contact support to change it." />
            {vendor.phone ? (
              <LockedRow label="Phone number" value={vendor.phone} hint="Contact support to change it." />
            ) : (
              <AddPhoneRow onSaved={reload} />
            )}
          </section>

          {/* Verifiable details */}
          <section id="verification" className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <SectionTitle icon={ShieldCheck} title="Business verification" note="Each item is reviewed separately. Once sent, it is locked." />
            <VerifyRow kind="cac" label="CAC registration number (needed for your shop to go live)" initial={vendor.cac} verified={vendor.cacVerified} info={vendor.verification.cac} withDocument />
            <VerifyRow kind="tin" label="Tax ID (needed to receive payouts)" initial={vendor.tin} verified={vendor.tinVerified} info={vendor.verification.tin} withDocument />
            <VerifyRow kind="address" label="Business address" initial={vendor.address} verified={vendor.addressVerified} info={vendor.verification.address} textarea />
          </section>

          <BankSection bank={vendor.bank} info={vendor.verification.bank} onChanged={reload} />
        </>
      )}

      {/* Notification sound on this device */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <SectionTitle icon={Bell} title="Notifications" note="Sound settings apply to this device only." />
        <PingSettings />
      </section>

      {/* Marketing emails (order, payout and security emails are always sent) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <SectionTitle icon={Mail} title="Emails" note="Choose which ShopSafeNG emails you want. Switch any of them off at any time." />
        <EmailPreferences />
      </section>

      {/* Security */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <SectionTitle icon={Phone} title="Security" />
        <div className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Password</p>
            <p className="mt-0.5 text-xs text-slate-600">Change the password you sign in with</p>
          </div>
          <button onClick={() => setPasswordOpen(true)} className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-slate-50">
            Change
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <button onClick={signOut} className="flex w-full items-center gap-3 px-4 py-3.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50">
          <LogOut size={17} /> Sign out
        </button>
      </section>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
