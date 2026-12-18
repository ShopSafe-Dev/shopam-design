'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight, Clock, Sparkles, X } from 'lucide-react';
import apiClient from '@/lib/api/config';

/**
 * "Get set up" checklist (GET /api/accounts/setup). Steps come from real data, so they tick themselves off.
 * Hidden once everything is done, or when the person hides it (remembered on this device).
 */

interface SetupStep {
  key: string;
  title: string;
  hint: string;
  href: string;
  state: 'done' | 'pending' | 'todo';
  required: boolean;
}
interface SetupData {
  role: 'vendor' | 'customer';
  steps: SetupStep[];
  done: number;
  total: number;
  complete: boolean;
  live?: boolean;
}

const hideKey = (role: string) => `ss_setup_hidden_${role}`;

function isHidden(role: string): boolean {
  try {
    return localStorage.getItem(hideKey(role)) === '1';
  } catch {
    return false;
  }
}

export default function GetSetUp({ role, compact = false }: { role: 'vendor' | 'customer'; compact?: boolean }) {
  const [data, setData] = useState<SetupData | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (isHidden(role)) return;
    let active = true;
    apiClient
      .get<SetupData>('/api/accounts/setup', { params: { role } })
      .then((r) => {
        if (!active) return;
        setData(r.data);
        setHidden(false);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [role]);

  if (hidden || !data || data.complete) return null;

  const hide = () => {
    try {
      localStorage.setItem(hideKey(role), '1');
    } catch {
      /* ignore */
    }
    setHidden(true);
  };

  const pct = Math.round((data.done / Math.max(1, data.total)) * 100);
  const next = data.steps.find((s) => s.state === 'todo') ?? data.steps.find((s) => s.state === 'pending');
  const steps = compact ? data.steps.filter((s) => s.state !== 'done').slice(0, 3) : data.steps;

  return (
    <section aria-labelledby={`setup-${role}`} className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <h2 id={`setup-${role}`} className="flex items-center gap-1.5 text-base font-bold text-ink">
            <Sparkles size={16} className="text-[#FA3728]" /> Get set up
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {role === 'vendor'
              ? data.live
                ? 'Your shop is live. Finish these to sell and get paid smoothly.'
                : 'A few steps to get your shop live and selling.'
              : 'A few quick things to make ShopSafeNG yours.'}
          </p>
        </div>
        <button onClick={hide} aria-label="Hide the set-up checklist" className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-ink">
          <X size={16} />
        </button>
      </div>

      <div className="px-4">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
          <span>{data.done} of {data.total} done</span>
          <span>{pct}%</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Set-up progress">
          <div className="h-full rounded-full bg-[#FA3728] transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="mt-2 divide-y divide-slate-100">
        {steps.map((s) => {
          const isNext = next?.key === s.key;
          return (
            <li key={s.key}>
              <Link
                href={s.href}
                className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 ${s.state === 'done' ? 'opacity-60' : ''}`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                    s.state === 'done'
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : s.state === 'pending'
                        ? 'border-amber-400 bg-amber-50 text-amber-600'
                        : isNext
                          ? 'border-[#FA3728] text-[#FA3728]'
                          : 'border-slate-300 text-transparent'
                  }`}
                  aria-hidden
                >
                  {s.state === 'done' ? <Check size={13} strokeWidth={3} /> : s.state === 'pending' ? <Clock size={12} /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-semibold ${s.state === 'done' ? 'text-slate-500 line-through' : 'text-ink'}`}>
                    {s.title}
                    {s.required && s.state !== 'done' && (
                      <span className="ml-1.5 rounded-full bg-[#FA3728]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#FA3728]">Needed to go live</span>
                    )}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {s.state === 'pending' ? 'Sent. Waiting for our team to review it.' : s.hint}
                  </span>
                </span>
                {s.state !== 'done' && <ChevronRight size={16} className="shrink-0 text-slate-400" />}
                <span className="sr-only">{s.state === 'done' ? 'Done' : s.state === 'pending' ? 'In review' : 'To do'}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
