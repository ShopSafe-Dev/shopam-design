'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Check, Hash, Loader2, Plus } from 'lucide-react';
import AppHeader from '../../components/AppHeader';
import BottomNav from '../../components/BottomNav';
import PostCard from '../../components/feed/PostCard';
import { toFeedPost, type FeedPost } from '../../components/feed/data';
import { isAuthError, personalFeedApi } from '@/lib/feed/api';
import { compactNumber } from '@/lib/format';

/** /tags/<name>: every post with that hashtag, newest first, and a follow button. */
export default function HashtagPage() {
  const { tag } = useParams<{ tag: string }>();
  const name = decodeURIComponent(tag || '').toLowerCase();
  const router = useRouter();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [meta, setMeta] = useState<{ posts: number; followers: number; following: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const res = await personalFeedApi.hashtag(name, p);
        const mapped = (res.results ?? []).map(toFeedPost);
        setPosts((prev) => (p === 1 ? mapped : [...prev, ...mapped]));
        setHasMore(!!res.next);
        setMeta({ posts: res.posts, followers: res.followers, following: res.is_following });
      } catch {
        setMissing(true);
      } finally {
        setLoading(false);
      }
    },
    [name]
  );

  useEffect(() => {
    void load(page);
  }, [page, load]);

  const toggleFollow = async () => {
    if (!meta) return;
    setBusy(true);
    try {
      if (meta.following) await personalFeedApi.unfollowHashtag(name);
      else await personalFeedApi.followHashtag(name);
      setMeta({ ...meta, following: !meta.following, followers: meta.followers + (meta.following ? -1 : 1) });
    } catch (e) {
      if (isAuthError(e)) router.push(`/auth/signin?redirect=${encodeURIComponent(`/tags/${name}`)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink antialiased">
      <AppHeader />
      <main className="mx-auto max-w-xl px-4 pb-40 pt-6 sm:pb-28">
        <Link href="/feed" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-ink">
          <ArrowLeft size={16} /> Feed
        </Link>

        <div className="mb-5 flex items-center justify-between gap-3 rounded-3xl border border-slate-200/70 bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FA3728]/10 text-[#FA3728]">
              <Hash size={20} />
            </span>
            <div>
              <h1 className="text-lg font-bold text-ink">#{name}</h1>
              {meta && (
                <p className="text-xs text-slate-500">
                  {compactNumber(meta.posts)} posts · {compactNumber(meta.followers)} followers
                </p>
              )}
            </div>
          </div>
          {meta && (
            <button
              type="button"
              onClick={() => void toggleFollow()}
              disabled={busy}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                meta.following ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-ink text-white hover:bg-[#FA3728]'
              }`}
            >
              {meta.following ? <Check size={13} /> : <Plus size={13} />}
              {meta.following ? 'Following' : 'Follow'}
            </button>
          )}
        </div>

        {missing ? (
          <div className="rounded-3xl border border-dashed border-slate-200 py-14 text-center">
            <p className="text-base font-semibold text-ink">No posts with #{name}</p>
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post, i) => (
              <PostCard key={post.id} post={post} index={i} />
            ))}
          </div>
        )}
        {loading && (
          <div className="mt-8 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-ink" />
          </div>
        )}
        {!loading && hasMore && (
          <div className="mt-6 text-center">
            <button
              onClick={() => setPage((p) => p + 1)}
              className="rounded-full border border-slate-200 bg-white px-8 py-2.5 text-sm font-semibold text-ink hover:border-ink"
            >
              Load more
            </button>
          </div>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
