'use client';

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { postsService } from '@/lib/api';
import { isPushOpen, subscribePush } from '@/lib/live/bus';
import { toFeedPost, type FeedPost } from '@/app/components/feed/data';

/**
 * New posts appear on the feed without a reload.
 *
 * Signed in: the server pushes `feed:new` / `feed:removed` over the notifications socket (notifications/events.py).
 * Guests have no socket, and a signed-in socket can drop: then page 1 is checked every 60 s while the tab is visible.
 *
 * A new post is added at the top straight away when the reader is near the top of the page. When they are further
 * down, it waits in `pending` and the page shows a "N new posts" button, so the list never jumps under them.
 */
const NEAR_TOP_PX = 300;
const POLL_MS = 60_000;

export function useLiveFeed(
  posts: FeedPost[],
  setPosts: Dispatch<SetStateAction<FeedPost[]>>,
  opts: { enabled: boolean; signedIn: boolean }
) {
  const [pending, setPending] = useState<FeedPost[]>([]);
  const known = useRef(new Set<string>());

  // Everything already on screen or waiting counts as known.
  useEffect(() => {
    const ids = new Set(posts.map((p) => p.id));
    pending.forEach((p) => ids.add(p.id));
    known.current = ids;
  }, [posts, pending]);

  const add = useCallback(
    (incoming: FeedPost[]) => {
      const fresh = incoming.filter((p) => p.id && !known.current.has(p.id));
      if (!fresh.length) return;
      fresh.forEach((p) => known.current.add(p.id));
      if (typeof window !== 'undefined' && window.scrollY < NEAR_TOP_PX) {
        setPosts((prev) => [...fresh, ...prev.filter((p) => !fresh.some((f) => f.id === p.id))]);
      } else {
        setPending((prev) => [...fresh, ...prev]);
      }
    },
    [setPosts]
  );

  const remove = useCallback(
    (id: string) => {
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setPending((prev) => prev.filter((p) => p.id !== id));
    },
    [setPosts]
  );

  // Push (signed in).
  useEffect(() => {
    if (!opts.enabled || !opts.signedIn) return;
    return subscribePush((ev) => {
      if (!ev.id) return;
      if (ev.topic === 'feed:removed') {
        remove(ev.id);
      } else if (ev.topic === 'feed:new' && !known.current.has(ev.id)) {
        postsService
          .getPost(ev.id as unknown as number)
          .then((raw) => add([toFeedPost(raw)]))
          .catch(() => {});
      }
    });
  }, [opts.enabled, opts.signedIn, add, remove]);

  // Poll (guests, or when the socket is down).
  useEffect(() => {
    if (!opts.enabled) return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      if (opts.signedIn && isPushOpen()) return;
      postsService
        .getPosts({ page: 1, page_size: 5 })
        .then((res) => add((res.results ?? []).map(toFeedPost)))
        .catch(() => {});
    };
    const t = setInterval(check, POLL_MS);
    return () => clearInterval(t);
  }, [opts.enabled, opts.signedIn, add]);

  /** Put the waiting posts on top and scroll up to them. */
  const showPending = useCallback(() => {
    setPending((waiting) => {
      if (waiting.length) setPosts((prev) => [...waiting, ...prev.filter((p) => !waiting.some((w) => w.id === p.id))]);
      return [];
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [setPosts]);

  return { pendingCount: pending.length, showPending };
}
