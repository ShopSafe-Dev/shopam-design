'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  ChevronRight,
  HelpCircle,
  Loader2,
  LogOut,
  Receipt,
  Settings,
  Store,
  Scale, Bookmark, ShoppingBag } from 'lucide-react';
import { apiClient, authService } from '@/lib/api';
import { useLiveRefresh } from '@/lib/live/useLiveRefresh';
import type { UserProfile } from '@/lib/api';
import GetSetUp from '@/app/components/onboarding/GetSetUp';
import ProfilePhoto from '@/app/components/profile/ProfilePhoto';
import AppBar from '@/app/components/ui/AppBar';
import BottomNav from '@/app/components/BottomNav';

function MenuRow({
  icon: Icon,
  title,
  subtitle,
  href,
}: {
  icon: React.ComponentType<{ size?: number }>;
  title: string;
  subtitle?: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3.5 border-b border-slate-100 px-4 py-3.5 transition-colors last:border-0 hover:bg-slate-50/60"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        {subtitle && <span className="mt-0.5 block text-xs text-slate-600">{subtitle}</span>}
      </span>
      <ChevronRight size={16} className="shrink-0 text-slate-400" />
    </Link>
  );
}

function initialsOf(user: UserProfile): string {
  const firstPart = user.first_name || user.username || '';
  const first = firstPart.charAt(0);
  let last = (user.last_name || '').charAt(0);
  if (!last && firstPart.includes(' ')) {
    const parts = firstPart.trim().split(/\s+/);
    if (parts.length > 1) last = parts[parts.length - 1].charAt(0);
  }
  return `${first}${last}`.toUpperCase().trim();
}

interface MyStats {
  following: number;
  orders: number;
  orders_in_progress: number;
}

function StatTile({ value, label, sub }: { value: number | null; label: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center">
      <p className="text-xl font-black text-ink">
        {value == null ? <Loader2 size={18} className="mx-auto my-1 animate-spin text-slate-300" /> : value.toLocaleString()}
      </p>
      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      {sub && <p className="mt-0.5 text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

export default function ProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [stats, setStats] = useState<MyStats | null>(null);

  // Silent refetch: keeps the last numbers on screen if a refresh fails.
  const loadStats = useCallback(async () => {
    const { data } = await apiClient.get<MyStats>('/api/accounts/me/stats');
    setStats(data);
  }, []);

  useEffect(() => {
    if (ready) void loadStats().catch(() => {});
  }, [ready, loadStats]);

  // Live: follow/unfollow on any device, or any order placed/changed. Also on focus and every 60 s as a fallback.
  useLiveRefresh(loadStats, { enabled: ready, topics: ['following', 'order'], interval: 60_000 });

  useEffect(() => {
    let active = true;
    const cached = authService.getCurrentUser();
    if (cached) {
      setUser(cached);
      setReady(true);
    }
    // Fresh copy from the server (the photo link is signed and expires). In a new tab
    // there is no cached user yet, so wait for the session to restore before deciding.
    void authService.ensureUser({ force: true }).then((u) => {
      if (!active) return;
      if (!u) {
        window.location.href = '/auth/signin?redirect=' + encodeURIComponent('/profile');
        return;
      }
      setUser(u);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <Loader2 className="animate-spin text-[#FA3728]" size={28} />
      </div>
    );
  }

  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username;

  const signOut = () => {
    authService.logout().finally(() => {
      window.location.href = '/';
    });
  };

  return (
    <div className="min-h-screen bg-canvas pb-28 md:pb-16">
      <AppBar
        title="Profile"
        showBack={false}
        action={
          <Link
            href="/profile/settings"
            aria-label="Settings"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
          >
            <Settings size={19} />
          </Link>
        }
      />

      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:px-6">
        {/* Identity */}
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5">
          <ProfilePhoto user={user} initials={initialsOf(user)} onChange={setUser} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-ink">{name}</h1>
            <p className="truncate text-sm text-slate-600">{user.email}</p>
            {user.phone && <p className="truncate text-xs text-slate-500">{user.phone}</p>}
          </div>
        </div>

        <GetSetUp role="customer" />

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <StatTile value={stats?.following ?? null} label="Following" />
          <StatTile
            value={stats?.orders ?? null}
            label="Orders"
            sub={stats && stats.orders_in_progress > 0 ? `${stats.orders_in_progress} in progress` : undefined}
          />
        </div>

        {/* Account */}
        <section className="space-y-2">
          <h2 className="px-1 text-[11px] font-bold uppercase tracking-widest text-slate-500">Account</h2>
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            <MenuRow icon={ShoppingBag} title="My orders" subtitle="Track, pay for and manage your orders" href="/chats" />
            <MenuRow icon={Settings} title="Settings" subtitle="Profile, password and notifications" href="/profile/settings" />
            <MenuRow icon={Bookmark} title="Saved" subtitle="Products and posts you saved" href="/saved" />
            <MenuRow icon={Receipt} title="Payment history" subtitle="Receipts for your orders" href="/profile/payments" />
            <MenuRow icon={Bell} title="Notifications" subtitle="Order and message updates" href="/notifications" />
            <MenuRow icon={Scale} title="My disputes" subtitle="Problems you reported on orders" href="/disputes" />
          </div>
        </section>

        {/* Others */}
        <section className="space-y-2">
          <h2 className="px-1 text-[11px] font-bold uppercase tracking-widest text-slate-500">Others</h2>
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            {user.is_vendor ? (
              <MenuRow icon={Store} title="Vendor dashboard" subtitle="Manage your shop" href="/dashboard" />
            ) : (
              <MenuRow icon={Store} title="Become a vendor" subtitle="Start selling on ShopSafeNG" href="/auth/signup" />
            )}
            <MenuRow icon={HelpCircle} title="Help & support" subtitle="Get answers and contact us" href="/support" />
          </div>
        </section>

        <button
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
        >
          <LogOut size={17} /> Sign out
        </button>

        <p className="pb-2 text-center text-[11px] text-slate-500">ShopSafeNG · v1.0</p>
      </div>

      <BottomNav />
    </div>
  );
}
