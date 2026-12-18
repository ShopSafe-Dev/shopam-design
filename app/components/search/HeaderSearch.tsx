'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Clock, Hash, Loader2, Search, Store, X } from 'lucide-react';
import apiClient from '@/lib/api/config';

/**
 * Search from every screen: products, shops and hashtags.
 *  - <HeaderSearch />        desktop: an input in the header with live suggestions underneath.
 *  - <HeaderSearchButton />  phones: a search icon that opens a full-screen search.
 * Enter (or "See all results") opens /explore?q=...; a "#tag" query opens the hashtag page.
 */

interface ProductHit { id: string; title: string; price: string; image?: string; shop: string }
interface ShopHit { id: string; name: string; logo?: string; category?: string }
interface Hits { products: ProductHit[]; shops: ShopHit[] }

const RECENT_KEY = 'ss_recent_searches';
const MIN_CHARS = 2;

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecent(q: string) {
  try {
    const list = [q, ...readRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    /* storage blocked: recent searches are a nicety */
  }
}

const naira = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? `₦${Math.round(n).toLocaleString('en-NG')}` : '';
};

/** Live suggestions for a query (debounced; older requests are ignored). */
function useSuggestions(query: string) {
  const [hits, setHits] = useState<Hits | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_CHARS || q.startsWith('#')) {
      setHits(null);
      setLoading(false);
      return;
    }
    const mine = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data } = await apiClient.get<any>('/api/commerce/search', { params: { q } });
        if (mine !== seq.current) return;
        const products = (Array.isArray(data?.products) ? data.products : data?.products?.results ?? [])
          .slice(0, 5)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((p: any): ProductHit => ({
            id: String(p.id),
            title: p.title ?? '',
            price: String(p.price_with_vat ?? p.price ?? ''), // what the buyer pays
            image: p.images?.[0]?.image_url,
            shop: p.owner_name ?? '',
          }));
        const shops = (Array.isArray(data?.vendors) ? data.vendors : [])
          .slice(0, 3)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          .map((v: any): ShopHit => ({
            id: String(v.vendor_id ?? v.id ?? ''),
            name: v.shop_name || v.business_name || '',
            logo: v.logo || undefined,
            category: v.business_category || undefined,
          }))
          .filter((s: ShopHit) => s.id && s.name);
        setHits({ products, shops });
      } catch {
        if (mine === seq.current) setHits({ products: [], shops: [] });
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  return { hits, loading };
}

type Item = { key: string; href: string; label: string; query?: string };

/** The list under the input: recent searches, hashtag shortcut, products, shops, "see all". */
function Results({
  query,
  hits,
  loading,
  recent,
  activeIndex,
  onPick,
  listId,
}: {
  query: string;
  hits: Hits | null;
  loading: boolean;
  recent: string[];
  activeIndex: number;
  onPick: (item: Item) => void;
  listId: string;
}) {
  const q = query.trim();
  const items = buildItems(q, hits, recent);
  let i = -1;
  const row = (item: Item, content: React.ReactNode) => {
    i += 1;
    const idx = i;
    return (
      <li key={item.key} id={`${listId}-${idx}`} role="option" aria-selected={activeIndex === idx}>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(item)}
          className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${activeIndex === idx ? 'bg-slate-100' : 'hover:bg-slate-50'}`}
        >
          {content}
        </button>
      </li>
    );
  };

  if (!q) {
    if (!recent.length) {
      return <p className="px-4 py-4 text-sm text-slate-500">Search for products, shops or #hashtags.</p>;
    }
    return (
      <ul role="listbox" id={listId} className="py-1">
        <li className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Recent</li>
        {items.map((item) =>
          row(item, (
            <>
              <Clock size={15} className="shrink-0 text-slate-400" />
              <span className="truncate text-ink">{item.label}</span>
            </>
          ))
        )}
      </ul>
    );
  }

  const products = hits?.products ?? [];
  const shops = hits?.shops ?? [];
  return (
    <ul role="listbox" id={listId} className="py-1">
      {q.startsWith('#') &&
        row(items[0], (
          <>
            <Hash size={15} className="shrink-0 text-[#FA3728]" />
            <span className="truncate text-ink">See posts tagged <strong>#{q.slice(1)}</strong></span>
          </>
        ))}
      {!q.startsWith('#') && loading && !hits && (
        <li className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500">
          <Loader2 size={15} className="animate-spin" /> Searching…
        </li>
      )}
      {products.length > 0 && <li className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Products</li>}
      {products.map((p) =>
        row(items.find((it) => it.key === `p-${p.id}`)!, (
          <>
            <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
              {p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-ink">{p.title}</span>
              <span className="block truncate text-xs text-slate-500">{[naira(p.price), p.shop].filter(Boolean).join(' · ')}</span>
            </span>
          </>
        ))
      )}
      {shops.length > 0 && <li className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Shops</li>}
      {shops.map((s) =>
        row(items.find((it) => it.key === `s-${s.id}`)!, (
          <>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100">
              {s.logo ? <img src={s.logo} alt="" className="h-full w-full object-cover" /> : <Store size={16} className="text-slate-400" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-ink">{s.name}</span>
              {s.category && <span className="block truncate text-xs text-slate-500">{s.category}</span>}
            </span>
          </>
        ))
      )}
      {hits && !products.length && !shops.length && !q.startsWith('#') && (
        <li className="px-4 py-3 text-sm text-slate-500">No quick matches. Try the full search.</li>
      )}
      {!q.startsWith('#') &&
        row(items[items.length - 1], (
          <>
            <Search size={15} className="shrink-0 text-[#FA3728]" />
            <span className="truncate font-semibold text-[#FA3728]">See all results for &ldquo;{q}&rdquo;</span>
          </>
        ))}
    </ul>
  );
}

function buildItems(q: string, hits: Hits | null, recent: string[]): Item[] {
  if (!q) return recent.map((r) => ({ key: `r-${r}`, href: `/explore?q=${encodeURIComponent(r)}`, label: r, query: r }));
  if (q.startsWith('#')) {
    const tag = q.slice(1).trim();
    return tag ? [{ key: 'tag', href: `/tags/${encodeURIComponent(tag)}`, label: q, query: q }] : [];
  }
  return [
    ...(hits?.products ?? []).map((p) => ({ key: `p-${p.id}`, href: `/products/${p.id}`, label: p.title, query: q })),
    ...(hits?.shops ?? []).map((s) => ({ key: `s-${s.id}`, href: `/vendors/${s.id}`, label: s.name, query: q })),
    { key: 'all', href: `/explore?q=${encodeURIComponent(q)}`, label: q, query: q },
  ];
}

/** Shared state + keyboard handling for both variants. */
function useSearchBox(onDone?: () => void) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const { hits, loading } = useSuggestions(query);
  const items = buildItems(query.trim(), hits, recent);

  useEffect(() => setActive(-1), [query, hits]);

  const go = useCallback(
    (item: Item) => {
      if (item.query) saveRecent(item.query);
      setOpen(false);
      setQuery('');
      onDone?.();
      router.push(item.href);
    },
    [router, onDone]
  );

  const onFocus = () => {
    setRecent(readRecent());
    setOpen(true);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(items.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(-1, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const q = query.trim();
      if (active >= 0 && items[active]) go(items[active]);
      else if (q.startsWith('#') && items[0]) go(items[0]);
      else if (q) go({ key: 'all', href: `/explore?q=${encodeURIComponent(q)}`, label: q, query: q });
    } else if (e.key === 'Escape') {
      setOpen(false);
      onDone?.();
    }
  };

  return { query, setQuery, open, setOpen, active, recent, hits, loading, go, onFocus, onKeyDown };
}

/** Desktop header search with a suggestion dropdown. */
export function HeaderSearch({ className = '' }: { className?: string }) {
  const box = useSearchBox();
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);

  const { open, setOpen } = box;
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open, setOpen]);

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 transition-colors focus-within:border-ink focus-within:bg-white">
        <Search size={16} className="shrink-0 text-slate-500" />
        <input
          type="search"
          value={box.query}
          onChange={(e) => { box.setQuery(e.target.value); box.setOpen(true); }}
          onFocus={box.onFocus}
          onKeyDown={box.onKeyDown}
          placeholder="Search products, shops, #tags"
          aria-label="Search products, shops and hashtags"
          role="combobox"
          aria-expanded={box.open}
          aria-controls={listId}
          aria-activedescendant={box.active >= 0 ? `${listId}-${box.active}` : undefined}
          className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-slate-500 focus:outline-none"
        />
        {box.query && (
          <button type="button" onClick={() => box.setQuery('')} aria-label="Clear search" className="text-slate-400 hover:text-ink">
            <X size={15} />
          </button>
        )}
      </div>
      {box.open && (
        <div className="absolute inset-x-0 top-full z-[60] mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
          <Results query={box.query} hits={box.hits} loading={box.loading} recent={box.recent} activeIndex={box.active} onPick={box.go} listId={listId} />
        </div>
      )}
    </div>
  );
}

/** Phones: a search icon that opens a full-screen search. */
export function HeaderSearchButton({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 ${className}`}
      >
        <Search size={19} />
      </button>
      {open && typeof document !== 'undefined' && createPortal(<SearchSheet onClose={close} />, document.body)}
    </>
  );
}

function SearchSheet({ onClose }: { onClose: () => void }) {
  const box = useSearchBox(onClose);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    box.onFocus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-[150] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Search">
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5">
        <button type="button" onClick={onClose} aria-label="Close search" className="flex h-9 w-9 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100">
          <ArrowLeft size={20} />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-slate-100 px-3.5 py-2">
          <Search size={16} className="shrink-0 text-slate-500" />
          <input
            ref={input}
            type="search"
            enterKeyHint="search"
            value={box.query}
            onChange={(e) => box.setQuery(e.target.value)}
            onKeyDown={box.onKeyDown}
            placeholder="Search products, shops, #tags"
            aria-label="Search products, shops and hashtags"
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={box.active >= 0 ? `${listId}-${box.active}` : undefined}
            className="min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-slate-500 focus:outline-none"
          />
          {box.query && (
            <button type="button" onClick={() => box.setQuery('')} aria-label="Clear search" className="text-slate-400">
              <X size={16} />
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <Results query={box.query} hits={box.hits} loading={box.loading} recent={box.recent} activeIndex={box.active} onPick={box.go} listId={listId} />
      </div>
    </div>
  );
}
