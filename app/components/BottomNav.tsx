'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Newspaper, Compass, ShoppingCart, MessageCircle, User } from 'lucide-react';
import UnreadBadge from './chat/UnreadBadge';
import { useUnreadTotal } from '@/lib/chat/hooks';

// Phones: five tabs. Vendors (shops) live inside Products as a second tab (ShopTabs), so the bar is not cramped.
// Same order as the desktop header: Feed, Products (and Vendors), then cart, orders, profile.
const TABS = [
  { href: '/feed', label: 'Feed', icon: Newspaper, also: [] as string[] },
  { href: '/explore', label: 'Products', icon: Compass, also: ['/vendors'] },
  { href: '/cart', label: 'Cart', icon: ShoppingCart, also: [] },
  { href: '/chats', label: 'Orders & chats', icon: MessageCircle, also: ['/disputes'] },
  { href: '/profile', label: 'Profile', icon: User, also: ['/saved', '/notifications', '/support'] },
];

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Shared mobile bottom navigation for the customer-facing app. */
export default function BottomNav() {
  const pathname = usePathname();
  const unread = useUnreadTotal();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="flex items-center justify-around">
        {TABS.map((tab) => {
          const active = under(pathname, tab.href) || tab.also.some((p) => under(pathname, p));
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2"
            >
              <span className="relative">
                <Icon size={21} className={active ? 'text-[#FA3728]' : 'text-slate-500'} strokeWidth={active ? 2.5 : 2} />
                {tab.href === '/chats' && <UnreadBadge count={unread} className="absolute -right-2 -top-1.5" />}
              </span>
              <span className={`max-w-full truncate px-0.5 text-[10px] ${active ? 'font-bold text-[#FA3728]' : 'font-medium text-slate-500'}`}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
