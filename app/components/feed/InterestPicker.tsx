'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { personalFeedApi, type FeedInterests } from '@/lib/feed/api';

/**
 * "What do you like?" card at the top of the feed, shown once to signed-in users until they save or skip it.
 * Skippable: the feed still learns from what they do.
 */
export default function InterestPicker({ onSaved }: { onSaved: () => void }) {
  const [data, setData] = useState<FeedInterests | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    personalFeedApi
      .interests()
      .then((d) => {
        setData(d);
        setPicked(d.categories);
      })
      .catch(() => setGone(true));
  }, []);

  if (gone || !data || !data.show_picker) return null;

  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((c) => c !== id) : [...cur, id]));

  const save = async () => {
    setBusy(true);
    try {
      await personalFeedApi.saveInterests(picked);
      setGone(true);
      onSaved();
    } catch {
      setBusy(false);
    }
  };

  const skip = () => {
    setGone(true);
    personalFeedApi.skipInterests().catch(() => {});
  };

  return (
    <div className="mb-5 rounded-3xl border border-slate-200/70 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-[#FA3728]" />
          <div>
            <h2 className="text-sm font-bold text-ink">What are you into?</h2>
            <p className="mt-0.5 text-xs text-slate-600">Pick a few and your feed starts with them. You can skip this.</p>
          </div>
        </div>
        <button type="button" onClick={skip} aria-label="Skip" className="rounded-full p-1 text-slate-400 hover:text-ink">
          <X size={16} />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {data.options.map((o) => {
          const on = picked.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => toggle(o.id)}
              aria-pressed={on}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors ${
                on ? 'bg-ink text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {on && <Check size={12} />} {o.label}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={busy || picked.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FA3728] px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy && <Loader2 size={14} className="animate-spin" />} Show me these
        </button>
        <button type="button" onClick={skip} className="text-xs font-semibold text-slate-500 hover:text-ink">
          Skip
        </button>
      </div>
    </div>
  );
}
