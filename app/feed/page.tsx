'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Home, Hash, Loader2, ArrowUp, Users, Clock, Flame } from 'lucide-react';
import { authService, productsService, vendorsService } from '@/lib/api';
import type { ProductService, Vendor } from '@/lib/api';
import AppHeader from '../components/AppHeader';
import PostCard from '../components/feed/PostCard';
import { toFeedPost, type FeedPost } from '../components/feed/data';
import BottomNav from '../components/BottomNav';
import { useLiveFeed } from '@/lib/feed/useLiveFeed';
import { personalFeedApi, type FeedTab } from '@/lib/feed/api';
import InterestPicker from '../components/feed/InterestPicker';
import GetSetUp from '../components/onboarding/GetSetUp';
import StoriesBar from '../components/stories/StoriesBar';
import { withVat } from '@/lib/format';

export default function FeedPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [newProducts, setNewProducts] = useState<ProductService[]>([]);
  // Unknown until we know whether the visitor is signed in: signed in starts on For you, signed out on Latest.
  const [tab, setTab] = useState<FeedTab | null>(null);
  const [signedOutFollowing, setSignedOutFollowing] = useState(false);
  const [trendingTags, setTrendingTags] = useState<{ name: string; posts: number }[]>([]);

  useEffect(() => {
    let active = true;
    // A new tab has no cached user yet: restore the session before choosing guest or signed-in view.
    void (async () => {
      const user = authService.getCurrentUser() ?? (await authService.ensureUser());
      if (!active) return;
      setIsAuthenticated(!!user);
      setTab(user ? 'foryou' : 'latest');
    })();
    personalFeedApi.trendingHashtags().then(setTrendingTags).catch(() => {});
    vendorsService.getVendors({ page_size: 5 }).then((r) => setVendors(r.results)).catch(() => {});
    productsService.getProducts({ page: 1, page_size: 4, ordering: '-created_at' }).then((r) => setNewProducts(r.results)).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // "For you" is ranked for this person on the server (social/feed.py); "Following" is newest first.
  const loadPage = useCallback(
    async (p: number) => {
      if (!tab) return;
      setLoading(true);
      setFailed(false);
      try {
        const res = await personalFeedApi.feed(tab, p, 10);
        const mapped = (res.results ?? []).map(toFeedPost);
        setPosts((prev) => (p === 1 ? mapped : [...prev, ...mapped.filter((m) => !prev.some((x) => x.id === m.id))]));
        setHasMore(!!res.next);
        setSignedOutFollowing(!!res.signed_out);
      } catch {
        setFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [tab]
  );

  useEffect(() => {
    void loadPage(page);
  }, [page, loadPage]);

  const switchTab = (t: FeedTab) => {
    if (t === tab) return;
    setPosts([]);
    setPage(1);
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  // Drop a hidden post (or every post of a hidden shop) from the list.
  const onHide = (kind: 'post' | 'shop', post: FeedPost) => {
    if (kind === 'shop') {
      setTimeout(() => setPosts((prev) => prev.filter((p) => p.id === post.id || p.vendorProfileId !== post.vendorProfileId)), 1500);
    }
  };

  // New posts arrive live (push when signed in, a 60 s check otherwise).
  const { pendingCount, showPending } = useLiveFeed(posts, setPosts, {
    enabled: !loading || posts.length > 0,
    signedIn: isAuthenticated,
  });

  // Public tabs for everyone; For you (personal) and Following only make sense signed in.
  const tabs: { id: FeedTab; label: string; icon: typeof Home }[] = isAuthenticated
    ? [
        { id: 'foryou', label: 'For you', icon: Home },
        { id: 'following', label: 'Following', icon: Users },
        { id: 'latest', label: 'Latest', icon: Clock },
      ]
    : [
        { id: 'latest', label: 'Latest', icon: Clock },
        { id: 'foryou', label: 'Popular', icon: Flame },
      ];

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink antialiased">
      <AppHeader />

      <main className="mx-auto max-w-7xl px-4 pb-40 pt-6 sm:px-6 sm:pb-28 lg:px-8">
        {/* Accessible page heading — visibly redundant with the navbar */}
        <h1 className="sr-only">Feed</h1>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[200px_minmax(0,1fr)_200px] xl:grid-cols-[240px_minmax(0,1fr)_240px]">
          {/* Left rail — feed filters + trending tags */}
          <aside className="hidden self-start lg:sticky lg:top-24 lg:block">
            <div className="rounded-2xl border border-slate-200/70 bg-white p-2">
              <nav className="space-y-0.5">
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const active = t.id === tab;
                  return (
                    <button
                      key={t.id}
                      onClick={() => switchTab(t.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                        active ? 'bg-ink text-white' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon size={17} />
                      {t.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {trendingTags.length > 0 && (
            <div className="mt-4 rounded-2xl border border-slate-200/70 bg-white p-4">
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">
                Trending tags
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {trendingTags.map(({ name: tag }) => (
                  <Link
                    key={tag}
                    href={`/tags/${encodeURIComponent(tag)}`}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-[#FA3728]/10 hover:text-[#FA3728]"
                  >
                    <Hash size={10} />
                    {tag}
                  </Link>
                ))}
              </div>
            </div>
            )}
          </aside>

          {/* Center — the feed timeline */}
          <div className="mx-auto w-full max-w-xl">
            <StoriesBar signedIn={isAuthenticated} />
            {isAuthenticated && <InterestPicker onSaved={() => { setPage(1); void loadPage(1); }} />}
            {isAuthenticated && <div className="mb-4"><GetSetUp role="customer" compact /></div>}

            {/* Tabs (mobile; the left rail has them on large screens) */}
            <div className={`mb-4 grid gap-1 rounded-full bg-white p-1 ring-1 ring-slate-200 lg:hidden ${tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`rounded-full py-2 text-sm font-bold transition-colors ${tab === t.id ? 'bg-ink text-white' : 'text-slate-600'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {!isAuthenticated && tab && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3">
                <p className="text-sm text-slate-600">
                  <span className="font-semibold text-ink">Sign in</span> for a feed picked for you and posts from shops you follow.
                </p>
                <Link href="/auth/signin?redirect=%2Ffeed" className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#FA3728]">
                  Sign in
                </Link>
              </div>
            )}
            {pendingCount > 0 && (
              <div className="pointer-events-none sticky top-20 z-30 flex justify-center">
                <button
                  type="button"
                  onClick={showPending}
                  className="pointer-events-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#FA3728] px-4 py-2 text-sm font-bold text-white shadow-lg shadow-[#FA3728]/30 transition-transform hover:scale-105"
                >
                  <ArrowUp size={15} />
                  {pendingCount === 1 ? '1 new post' : `${pendingCount} new posts`}
                </button>
              </div>
            )}
            <div className="space-y-5">
              {posts.map((post, index) => (
                <PostCard key={post.id} post={post} index={index} onHide={onHide} />
              ))}
            </div>

            {(loading || !tab) && (
              <div className="mt-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-ink" /></div>
            )}
            {!loading && failed && (
              <div className="mt-8 rounded-3xl border border-dashed border-slate-200 py-14 text-center">
                <p className="text-base font-semibold text-ink">Could not load posts</p>
                <button onClick={() => void loadPage(page)} className="mt-3 rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white hover:bg-[#FA3728]">Try again</button>
              </div>
            )}
            {!loading && !failed && posts.length === 0 && (
              <div className="mt-8 rounded-3xl border border-dashed border-slate-200 py-14 text-center">
                <p className="text-base font-semibold text-ink">
                  {tab === 'following'
                    ? signedOutFollowing
                      ? 'Sign in to see shops you follow'
                      : 'Nothing from shops you follow yet'
                    : tab === 'foryou'
                      ? 'Nothing new for you yet'
                      : 'No posts yet'}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {tab === 'following'
                    ? signedOutFollowing
                      ? 'Follow shops and hashtags to build this feed.'
                      : 'Follow shops and hashtags, and their new posts land here.'
                    : tab === 'foryou'
                      ? authService.getCurrentUser()?.is_vendor
                        ? 'Your own posts are not shown here; they are on your shop page. Try Latest, or follow more shops.'
                        : 'Try Latest, or follow shops and pick what you are into.'
                      : 'Posts from vendors will show up here.'}
                </p>
              </div>
            )}
            {!loading && hasMore && (
              <div className="mt-6 text-center">
                <button
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-slate-200 bg-white px-8 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                  Load more posts
                </button>
              </div>
            )}
          </div>

          {/* Right rail — suggested vendors + trending products */}
          <aside className="hidden self-start lg:sticky lg:top-24 lg:block">
            <div className="rounded-2xl border border-slate-200/70 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Suggested vendors
                </h2>
                <Link
                  href="/vendors"
                  className="text-[11px] font-bold text-ink transition-colors hover:text-[#FA3728]"
                >
                  See all
                </Link>
              </div>
              <div className="space-y-3">
                {vendors.map((vendor) => (
                  <Link
                    key={vendor.id}
                    href={`/vendors/${encodeURIComponent(vendor.id)}`}
                    className="group flex items-center gap-3"
                  >
                    {vendor.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={vendor.avatar}
                        alt={vendor.name}
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-slate-900/5"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-black text-white">{vendor.name.charAt(0).toUpperCase()}</span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-[#FA3728]">
                        {vendor.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{vendor.category}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200/70 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  New products
                </h2>
                <Link
                  href="/explore"
                  className="text-[11px] font-bold text-ink transition-colors hover:text-[#FA3728]"
                >
                  See all
                </Link>
              </div>
              <div className="space-y-3">
                {newProducts.map((product) => (
                  <Link
                    key={product.id}
                    href={`/products/${product.id}`}
                    className="group flex items-center gap-3"
                  >
                    {product.images?.[0]?.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.images[0].image_url}
                        alt={product.title}
                        className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-slate-900/5"
                      />
                    ) : (
                      <span className="h-10 w-10 shrink-0 rounded-xl bg-slate-100" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink transition-colors group-hover:text-[#FA3728]">
                        {product.title}
                      </p>
                      <p className="truncate text-[11px] font-bold text-ink">
                        ₦{Math.round(withVat(Number(product.price) || 0, product)).toLocaleString()}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

          </aside>
        </div>
      </main>

      {/* Sign Up prompt (only for signed-out visitors) */}
      {!isAuthenticated && tab && (
        <div className="fixed bottom-16 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 p-3.5 backdrop-blur-xl sm:hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-ink">Join ShopSafeNG Today</p>
              <p className="text-xs text-slate-500">Like, comment, and shop</p>
            </div>
            <Link
              href="/auth/user-signup"
              className="shrink-0 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-black"
            >
              Sign Up
            </Link>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
