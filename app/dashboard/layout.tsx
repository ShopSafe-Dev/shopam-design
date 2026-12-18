'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { Bell, Lock } from 'lucide-react';
import apiClient, { API_ENDPOINTS } from '@/lib/api/config';
import { authService, notificationsService } from '@/lib/api';
import type { Notification } from '@/lib/api';
import { pageTitle } from './nav';
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import NotificationsPanel from './components/NotificationsPanel';
import { useNotificationPush } from '@/lib/notifications/useLive';
import { useVendorProfile } from '@/lib/vendor/useVendorProfile';
import { getMode, homeFor, setMode } from '@/lib/auth/mode';
import ModeSwitch from '@/app/components/ModeSwitch';
import ShopSafeLogo from '@/app/components/ui/ShopSafeLogo';

export default function VendorDashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [authChecked, setAuthChecked] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const authCheckRan = useRef(false);

  useEffect(() => {
    if (authCheckRan.current) return;
    authCheckRan.current = true;

    // Session is the HttpOnly cookie; ask the server who we are.
    authService.ensureUser().then((u) => {
      if (!u) {
        window.location.replace('/auth/signin?redirect=' + encodeURIComponent(pathname));
        return;
      }
      const m = getMode(u);
      if (m !== 'vendor') {
        window.location.replace(homeFor(m));
        return;
      }
      setAuthChecked(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ping = () => {
      if (document.hidden) return;
      apiClient.get(API_ENDPOINTS.AUTH.PROFILE, { headers: { 'X-Keepalive': 'true' } }).catch(() => {});
    };
    const id = setInterval(ping, 4 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    notificationsService.list().then(setNotifications).catch(() => {});
  }, [authChecked]);
  // New likes, comments, shares, orders... appear in the bell without a reload.
  useNotificationPush(authChecked, () => {
    notificationsService.list().then(setNotifications).catch(() => {});
  });

  const { vendor: shop } = useVendorProfile();

  if (!authChecked) return null;

  const user = authService.getCurrentUser();
  const initial = (user?.first_name || user?.username || 'V').charAt(0).toUpperCase();
  const unread = notifications.filter((n) => !n.is_read).length;

  const markRead = (id: number) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    notificationsService.markRead(id).catch(() => {});
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    notificationsService.markAllRead().catch(() => {});
  };

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink antialiased">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur-md md:pl-60">
        <div className="flex items-center justify-between px-5 py-3.5 md:px-8">
          <div className="flex items-center">
            <Link href="/dashboard" className="md:hidden" aria-label="ShopSafeNG Dashboard">
              <ShopSafeLogo height={26} />
            </Link>
            <h1 className="hidden text-base font-bold text-ink md:block">{pageTitle(pathname)}</h1>
          </div>

          <div className="relative flex items-center gap-1.5">
            <div className="mr-1 md:hidden"><ModeSwitch compact /></div>
            <button
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
            >
              <Bell size={18} />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FA3728] px-1 text-[9px] font-bold text-white">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
            <NotificationsPanel open={notifOpen} items={notifications} onClose={() => setNotifOpen(false)} onMarkAllRead={markAllRead} onRead={markRead} />
            <Link
              href="/dashboard/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-xs font-bold text-white"
            >
              {initial}
            </Link>
          </div>
        </div>
      </header>

      {/* Desktop sidebar */}
      <Sidebar />

      {/* Content */}
      <main className="md:pl-60">
        <div className="mx-auto max-w-5xl px-5 pb-24 pt-6 md:px-8 md:pb-12 md:pt-9">
          {shop?.suspended && (
            <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p className="font-bold">Your shop is suspended.</p>
              <p className="mt-0.5">
                Your products and posts are hidden, you cannot take new orders and payouts are on hold.
                {shop.suspendedReason ? ` Reason: ${shop.suspendedReason}` : ''}{' '}
                <Link href="/dashboard/support" className="font-semibold underline">Contact support</Link>
              </p>
            </div>
          )}
          {shop?.vendorLock && !pathname.startsWith('/dashboard/settings') ? (
            <LockedShop message={shop.vendorLock.message} />
          ) : (
          <>
          {shop?.vendorLock && (
            <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p className="font-bold">Selling is locked.</p>
              <p className="mt-0.5">{shop.vendorLock.message}</p>
            </div>
          )}
          {shop && !shop.suspended && !shop.shopLive && !shop.vendorLock && (
            <div role="status" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="font-bold">Your shop is not live yet.</p>
              <p className="mt-0.5">
                {shop.shopHiddenReason || 'Your shop is hidden from buyers until your CAC registration is approved.'} You can
                set up your profile, add products and prepare posts; buyers will see them and can order once you are
                verified.{' '}
                <Link href="/dashboard/settings#verification" className="font-semibold underline">Verify your business</Link>
              </p>
            </div>
          )}
          {/* Only where money is shown (Home, Earnings); the same step is also in Get set up. */}
          {shop && shop.shopLive && shop.payoutBlocker && (pathname === '/dashboard' || pathname.startsWith('/dashboard/earnings')) && (
            <div role="status" className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              <p className="font-bold">Payouts are waiting.</p>
              <p className="mt-0.5">
                {shop.payoutBlocker}{' '}
                <Link href="/dashboard/settings#verification" className="font-semibold underline">Go to Settings</Link>
              </p>
            </div>
          )}
          {children}
          </>
          )}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <BottomNav />
    </div>
  );
}


/** Shown instead of every dashboard page (except Settings) while selling is locked. */
function LockedShop({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-slate-200/80 bg-white p-6 text-center sm:p-8">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600"><Lock size={22} /></span>
      <h2 className="mt-4 text-lg font-black text-ink">Your shop is locked</h2>
      <p className="mt-2 text-sm text-slate-600">{message}</p>
      <p className="mt-2 text-xs text-slate-500">
        Your products, posts and orders come back as soon as your verification is approved.
      </p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Link href="/dashboard/settings#verification" className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-[#FA3728]">
          Go to verification
        </Link>
        <button
          type="button"
          onClick={() => { setMode('customer'); window.location.href = homeFor('customer'); }}
          className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-ink hover:border-ink"
        >
          Shop as a customer
        </button>
      </div>
    </div>
  );
}
