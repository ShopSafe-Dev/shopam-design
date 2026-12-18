'use client';

import { useEffect, useState } from 'react';
import { Landmark, Loader2 } from 'lucide-react';
import BankPicker from '@/app/components/bank/BankPicker';
import type { Bank, BankLookup } from '@/lib/api';
import { REFUND_ACCOUNT_WHY, refundAccountApi, type RefundAccount } from '@/lib/api/refundAccount';

function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    for (const k of ['message', 'detail', 'error']) if (typeof d[k] === 'string') return d[k] as string;
    const flat = Object.values(d).flat().filter((v) => typeof v === 'string');
    if (flat.length) return flat.join(' ');
  }
  return fallback;
}

const inputCls = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-ink outline-none focus:border-ink sm:text-sm';

/**
 * Add, view, change or remove the refund bank account on file.
 * compact: a short prompt for checkout; it opens the full form when tapped.
 */
export default function RefundAccountCard({ compact = false, onSaved }: { compact?: boolean; onSaved?: (a: RefundAccount) => void }) {
  const [account, setAccount] = useState<RefundAccount | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [bank, setBank] = useState<Bank | null>(null);
  const [number, setNumber] = useState('');
  const [lookup, setLookup] = useState<BankLookup | null>(null);
  const [password, setPassword] = useState('');
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    refundAccountApi
      .get()
      .then((a) => setAccount(a))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const reset = () => {
    setLookup(null);
    setError('');
  };

  const find = async () => {
    reset();
    if (!bank) return setError('Choose your bank.');
    if (!/^\d{10}$/.test(number)) return setError('Enter the 10-digit account number.');
    setBusy(true);
    try {
      setLookup(await refundAccountApi.resolve(number, bank.code));
    } catch (e) {
      setError(apiError(e, 'Could not look up that account.'));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!lookup) return;
    setBusy(true);
    setError('');
    try {
      const saved = await refundAccountApi.confirm(lookup.account_number, lookup.bank_code, account ? password : undefined);
      setAccount(saved);
      setEditing(false);
      setPassword('');
      setNumber('');
      setBank(null);
      reset();
      onSaved?.(saved);
    } catch (e) {
      setError(apiError(e, 'Could not save the account.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await refundAccountApi.remove(password);
      setAccount(null);
      setRemoving(false);
      setPassword('');
    } catch (e) {
      setError(apiError(e, 'Could not remove the account.'));
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;

  // Checkout: one line when it is already on file; a short prompt when it is not.
  if (compact && !editing) {
    if (account) {
      return (
        <p className="flex items-center gap-2 text-xs text-slate-600">
          <Landmark size={14} className="shrink-0 text-slate-500" />
          Refunds go to {account.account_name}, {account.bank_name} ••••{account.account_number.slice(-4)}.
        </p>
      );
    }
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
        <p className="text-[13px] font-semibold text-amber-900">Add a refund account</p>
        <p className="mt-0.5 text-xs leading-relaxed text-amber-800">{REFUND_ACCOUNT_WHY}</p>
        <button type="button" onClick={() => setEditing(true)} className="mt-2 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white">
          Add it now
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 py-4">
      <p className="text-xs leading-relaxed text-slate-600">{REFUND_ACCOUNT_WHY}</p>

      {account && !editing && !removing && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{account.account_name}</p>
            <p className="mt-0.5 text-xs text-slate-600">
              {account.bank_name} • ••••{account.account_number.slice(-4)}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => setEditing(true)} className="rounded-full border border-slate-200 px-3.5 py-2 text-[13px] font-semibold text-ink hover:border-ink">
              Change
            </button>
            <button type="button" onClick={() => setRemoving(true)} className="rounded-full px-2 py-2 text-[13px] font-semibold text-red-600 hover:underline">
              Remove
            </button>
          </div>
        </div>
      )}

      {removing && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
          <p className="text-sm text-ink">Remove your refund account? Refunds of card payments will need to be arranged through support.</p>
          <label htmlFor="refund-remove-password" className="block text-xs font-semibold text-slate-600">
            Your password
          </label>
          <input id="refund-remove-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
          <div className="flex gap-2">
            <button type="button" onClick={remove} disabled={busy || !password} className="rounded-full bg-red-600 px-4 py-2 text-[13px] font-bold text-white disabled:opacity-60">
              Remove
            </button>
            <button type="button" onClick={() => { setRemoving(false); setPassword(''); setError(''); }} className="rounded-full border border-slate-200 px-4 py-2 text-[13px] font-semibold text-ink">
              Keep it
            </button>
          </div>
        </div>
      )}

      {(!account || editing) && !removing && (
        <div className="space-y-3">
          <BankPicker id="refund-bank" value={bank} onChange={(b) => { setBank(b); reset(); }} />
          <div>
            <label htmlFor="refund-number" className="mb-1 block text-xs font-semibold text-slate-500">
              Account number
            </label>
            <input
              id="refund-number"
              inputMode="numeric"
              autoComplete="off"
              value={number}
              onChange={(e) => { setNumber(e.target.value.replace(/\D/g, '').slice(0, 10)); reset(); }}
              placeholder="10 digits"
              className={inputCls}
            />
          </div>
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
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  This name does not look like the name on your ShopSafeNG account. Check it is the right account before you save.
                </p>
              )}
              {account && (
                <div>
                  <label htmlFor="refund-password" className="mb-1 block text-xs font-semibold text-slate-600">
                    Your password (needed to change it)
                  </label>
                  <input id="refund-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputCls} />
                </div>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={save} disabled={busy || (!!account && !password)} className="flex items-center gap-2 rounded-full bg-[#FA3728] px-5 py-2.5 text-[13px] font-bold text-white disabled:opacity-60">
                  {busy && <Loader2 size={14} className="animate-spin" />} Save refund account
                </button>
                <button type="button" onClick={reset} className="rounded-full border border-slate-200 px-4 py-2.5 text-[13px] font-semibold text-ink">
                  Wrong account
                </button>
              </div>
            </div>
          )}
          {(account || compact) && (
            <button type="button" onClick={() => { setEditing(false); reset(); setPassword(''); }} className="text-xs font-semibold text-slate-500 underline">
              Cancel
            </button>
          )}
        </div>
      )}

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
