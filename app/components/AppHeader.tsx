'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { MessageCircle, ShoppingCart } from 'lucide-react';
import { cartService } from '@/lib/api';
import ProfileButton from './ProfileButton';
import NotificationsBell from './NotificationsBell';
import ShopSafeLogo from './ui/ShopSafeLogo';
import UnreadBadge from './chat/UnreadBadge';
import { useUnreadTotal } from '@/lib/chat/hooks';
import { useMode } from '@/lib/auth/useMode';
import { HeaderSearch, HeaderSearchButton } from './search/HeaderSearch';
import { CART_UPDATED } from '@/lib/api/cart';

// Same names and order as the phone bottom bar (BottomNav): Feed, Products, Vendors.
const TABS = [
  { href: '/feed', label: 'Feed' },
  { href: '/explore', label: 'Products' },
  { href: '/vendors', label: 'Vendors' },
];

function CartLink({ count }: { count: number }) {
  return (
    <Link
      href="/cart"
      aria-label="Cart"
      className="relative hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 md:flex"
    >
      <ShoppingCart size={19} />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FA3728] px-1 text-[10px] font-bold text-white">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}

/** Chat entry. Customers go to /chats, vendors to their own inbox. Hidden for guests and staff. */
function ChatLink() {
  const { mode } = useMode();
  const unread = useUnreadTotal();
  if (mode !== 'customer' && mode !== 'vendor') return null;
  const href = mode === 'vendor' ? '/dashboard/messages' : unread > 0 ? '/chats?tab=messages' : '/chats';
  return (
    <Link
      href={href}
      aria-label={unread > 0 ? `Orders and chats, ${unread} unread` : 'Orders and chats'}
      className="relative hidden h-9 w-9 shrink-0 md:flex items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
    >
      <MessageCircle size={19} />
      <UnreadBadge count={unread} className="absolute -right-0.5 -top-0.5" />
    </Link>
  );
}

/**
 * Responsive app bar:
 *  - Desktop: single full-bleed row — logo | centered nav links | cart · bell · avatar.
 *  - Mobile:  two tiers — logo + actions on top, nav links underneath.
 */
export default function AppHeader() {
  const pathname = usePathname();
  const { mode } = useMode();
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const count = await cartService.getCartItemCount();
        if (active) setCartCount(count);
      } catch {
        /* cart count is non-critical */
      }
    };
    refresh();
    window.addEventListener(CART_UPDATED, refresh);
    return () => {
      active = false;
      window.removeEventListener(CART_UPDATED, refresh);
    };
  }, []);

  const renderTabs = (className: string) => (
    <nav className={`items-center justify-center gap-6 lg:gap-8 ${className}`}>
      {TABS.map((tab) => {
        const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`relative px-1 py-2 text-sm font-semibold transition-colors ${active ? 'text-ink' : 'text-slate-500 hover:text-ink'
              }`}
          >
            {tab.label}
            {active && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#FA3728]" />}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Signed in: the logo goes to the feed (home of the app). Guests: the landing page. */}
        <Link href={mode ? '/feed' : '/'} className="flex shrink-0 items-center" aria-label="ShopSafeNG home">
          <ShopSafeLogo height={30} className="sm:h-8" />
        </Link>

        {/* Desktop nav links */}
        {renderTabs('hidden md:flex')}

        {/* Desktop search: every page */}
        <HeaderSearch className="hidden min-w-0 flex-1 md:block md:max-w-md lg:max-w-lg" />

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <HeaderSearchButton className="md:hidden" />
          <CartLink count={cartCount} />
          <ChatLink />
          {/* Guests have no notifications; the bell only shows when signed in. */}
          {mode && <NotificationsBell />}
          <ProfileButton />
        </div>
      </div>

      {/* Phones: these sections are in the bottom bar (BottomNav), so no second row here. */}
    </header>
  );
}
