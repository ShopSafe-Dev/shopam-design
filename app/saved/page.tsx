'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, Loader2 } from 'lucide-react';
import AppHeader from '@/app/components/AppHeader';
import BottomNav from '@/app/components/BottomNav';
import PostCard from '@/app/components/feed/PostCard';
import { toFeedPost, type FeedPost } from '@/app/components/feed/data';
import ProductCard from '@/app/explore/components/ProductCard';
import { authService } from '@/lib/api';
import { savedApi, type SavedKind } from '@/lib/api/saved';
import type { ProductService } from '@/lib/api/types';

/** The shopper's saved posts and products (bookmark / heart buttons). */
export default function SavedPage() {
  const router = useRouter();
  const [tab, setTab] = useState<SavedKind>('product');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [products, setProducts] = useState<ProductService[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authService.getCurrentUser()) return;
    // New tab: restore the session before deciding.
    void authService.ensureUser().then((u) => {
      if (!u) router.replace(`/auth/signin?redirect=${encodeURIComponent('/saved')}`);
    });
  }, [router]);

  const load = useCallback(async (kind: SavedKind, p: number) => {
    setLoading(true);
    setError('');
    try {
      const res = await savedApi.list(kind, p);
      if (kind === 'post') {
        const mapped = (res.results as unknown[]).map((r) => toFeedPost(r));
        setPosts((prev) => (p === 1 ? mapped : [...prev, ...mapped]));
      } else {
        const list = res.results as ProductService[];
        setProducts((prev) => (p === 1 ? list : [...prev, ...list]));
      }
      setHasMore(res.has_more);
      setPage(p);
    } catch {
      setError('Could not load your saved items.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(tab, 1);
  }, [tab, load]);

  const empty = !loading && !error && (tab === 'post' ? posts.length === 0 : products.length === 0);

  return (
    <div className="min-h-screen bg-canvas pb-24">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 pt-6">
        <h1 className="text-2xl font-black tracking-tight text-ink">Saved</h1>
        <div className="mt-4 inline-flex rounded-full bg-white p-1 ring-1 ring-slate-200">
          {(['product', 'post'] as SavedKind[]).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-full px-5 py-2 text-sm font-semibold ${tab === k ? 'bg-ink text-white' : 'text-slate-600'}`}
            >
              {k === 'product' ? 'Products' : 'Posts'}
            </button>
          ))}
        </div>

        {error && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

        {empty && (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
            <Bookmark className="mx-auto text-slate-300" />
            <p className="mt-2 font-semibold text-ink">Nothing saved yet</p>
            <p className="text-sm text-slate-500">
              Tap the {tab === 'product' ? 'heart on a product' : 'bookmark on a post'} to keep it here.
            </p>
            <Link href={tab === 'product' ? '/explore' : '/feed'} className="mt-4 inline-block rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white">
              {tab === 'product' ? 'Browse products' : 'Open the feed'}
            </Link>
          </div>
        )}

        {tab === 'product' ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} onAddToCart={() => router.push(`/products/${p.id}`)} />
            ))}
          </div>
        ) : (
          <div className="mx-auto mt-5 max-w-2xl space-y-5">
            {posts.map((p, i) => (
              <PostCard key={p.id} post={p} index={i} />
            ))}
          </div>
        )}

        {loading && (
          <div className="mt-8 flex justify-center">
            <Loader2 className="animate-spin text-slate-400" />
          </div>
        )}
        {hasMore && !loading && (
          <div className="mt-6 text-center">
            <button onClick={() => void load(tab, page + 1)} className="rounded-full border border-slate-200 bg-white px-8 py-2.5 text-sm font-semibold text-ink">
              Load more
            </button>
          </div>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
