'use client';

import { useEffect, useRef } from 'react';
import { notificationsService } from '@/lib/api';
import type { Notification } from '@/lib/api';
import { useUser } from '@/lib/auth/useUser';
import { useUnreadTotal } from '@/lib/chat/hooks';
import { subscribePush } from '@/lib/live/bus';
import { bindPingUnlock, playPing } from '@/lib/notifications/ping';

const POLL_MS = 30_000;

/** Signed-in only. Chat runs its own socket/poll; this watches its unread total. */
function ChatPing() {
  const unread = useUnreadTotal();
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (prev.current !== null && unread > prev.current) playPing('messages');
    prev.current = unread;
  }, [unread]);
  return null;
}

/**
 * Plays a short sound when a new notification or chat message arrives while the app is open,
 * on any device (phone browser or computer). Mounted once in the root layout.
 * Notifications: live socket push when available, plus a 30-second check while the tab is visible.
 */
export default function NotificationPing() {
  const { user } = useUser();
  const seen = useRef<Set<number> | null>(null);
  const signedIn = Boolean(user);

  useEffect(() => {
    bindPingUnlock();
  }, []);

  useEffect(() => {
    if (!signedIn) {
      seen.current = null;
      return;
    }
    let active = true;

    const check = async () => {
      let items: Notification[];
      try {
        items = await notificationsService.list();
      } catch {
        return;
      }
      if (!active) return;
      const first = seen.current === null;
      const known = seen.current ?? new Set<number>();
      const fresh = items.filter((n) => !n.is_read && !known.has(n.id));
      items.forEach((n) => known.add(n.id));
      seen.current = known;
      // The first load only records what is already there; no sound for old items.
      if (!first && fresh.length > 0) playPing('orders');
    };

    void check();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void check();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    const unsub = subscribePush((ev) => {
      if (ev.topic === 'notification') void check();
    });

    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      unsub();
    };
  }, [signedIn]);

  return signedIn && !user?.is_admin ? <ChatPing /> : null;
}
