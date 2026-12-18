import { Home, Newspaper, Package, ShoppingBag, Wallet, User, Settings, MessageCircle, BarChart3, LifeBuoy, Tag } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** The one list of vendor dashboard pages (desktop sidebar, phone bottom bar + "More" sheet, page titles). */
export const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/dashboard/posts', label: 'Posts', icon: Newspaper },
  { href: '/dashboard/products', label: 'Products', icon: Package },
  { href: '/dashboard/sales', label: 'Sales & offers', icon: Tag },
  { href: '/dashboard/orders', label: 'Orders', icon: ShoppingBag },
  { href: '/dashboard/messages', label: 'Messages', icon: MessageCircle },
  { href: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/earnings', label: 'Earnings', icon: Wallet },
  { href: '/dashboard/profile', label: 'Profile', icon: User },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
  { href: '/dashboard/support', label: 'Help & support', icon: LifeBuoy },
];

/** On phones these four sit in the bottom bar; the rest go in the "More" sheet, in NAV_ITEMS order. */
export const PRIMARY_HREFS = ['/dashboard', '/dashboard/posts', '/dashboard/orders', '/dashboard/messages'];
export const PRIMARY_ITEMS: NavItem[] = PRIMARY_HREFS.map((h) => NAV_ITEMS.find((i) => i.href === h)!);
export const MORE_ITEMS: NavItem[] = NAV_ITEMS.filter((i) => !PRIMARY_HREFS.includes(i.href));

/** Home is /dashboard, the parent of every other page, so it only matches exactly. */
export function isNavActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function pageTitle(pathname: string): string {
  const found = NAV_ITEMS.find((item) => isNavActive(pathname, item.href));
  return found ? found.label : 'Vendor Dashboard';
}
