'use client';

import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { authService } from '@/lib/api';
import type { Bank } from '@/lib/api';

function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    for (const k of ['message', 'detail', 'error']) if (typeof d[k] === 'string') return d[k] as string;
  }
  return fallback;
}

/** Type-ahead bank picker. Searches on the server as you type (debounced), so the result is never a stale or partial list. */
export default function BankPicker({ value, onChange, id = 'bank-picker' }: { value: Bank | null; onChange: (bank: Bank | null) => void; id?: string }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Bank[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const seq = useRef(0);

  // Debounced server search. Only the latest request may update the list.
  useEffect(() => {
    if (!open) return;
    const my = ++seq.current;
    setSearching(true);
    setError('');
    const t = setTimeout(
      () => {
        authService
          .getBanks(query, 30)
          .then((r) => {
            if (my !== seq.current) return;
            setResults(r);
            setActive(0);
          })
          .catch((e) => {
            if (my === seq.current) setError(apiError(e, 'Could not search banks.'));
          })
          .finally(() => {
            if (my === seq.current) setSearching(false);
          });
      },
      query ? 250 : 0
    );
    return () => clearTimeout(t);
  }, [query, open]);

  useEffect(() => {
    const el = listRef.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  useEffect(() => {
    const away = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const pick = (b: Bank) => {
    onChange(b);
    setQuery('');
    setOpen(false);
  };

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault();
      pick(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={boxRef} className="relative">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-slate-500">Bank</label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          value={open ? query : value?.name ?? query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (value) onChange(null);
          }}
          onKeyDown={onKey}
          placeholder="Type your bank name, e.g. Moniepoint"
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm outline-none focus:border-ink"
        />
        {searching && <Loader2 size={15} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400" />}
      </div>
      {open && (
        <ul
          id={`${id}-list`}
          ref={listRef}
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {error && <li className="px-3 py-2 text-sm text-red-600">{error}</li>}
          {!error && !searching && results.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-500">{query ? <>No bank matches &quot;{query}&quot;.</> : 'No banks available.'}</li>
          )}
          {results.map((b, i) => (
            <li
              key={b.code}
              role="option"
              aria-selected={b.code === value?.code}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(b);
              }}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? 'bg-slate-100 text-ink' : 'text-slate-700'} ${b.code === value?.code ? 'font-bold' : ''}`}
            >
              {b.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

