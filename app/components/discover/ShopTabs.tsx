'use client';

import Link from 'next/link';

/**
 * Products | Vendors switch at the top of /explore and /vendors. On phones Vendors is not in the bottom bar,
 * so this is how people reach the shop list; on desktop it mirrors the header links.
 */
export default function ShopTabs({ active }: { active: 'products' | 'vendors' }) {
  const tab = (key: 'products' | 'vendors', href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? 'page' : undefined}
      className={`flex-1 rounded-full px-4 py-2 text-center text-sm font-semibold transition-colors ${
        active === key ? 'bg-ink text-white shadow-sm' : 'text-slate-600 hover:text-ink'
      }`}
    >
      {label}
    </Link>
  );
  return (
    <div className="mx-auto flex w-full max-w-xs rounded-full border border-slate-200 bg-white p-1 md:hidden">
      {tab('products', '/explore', 'Products')}
      {tab('vendors', '/vendors', 'Vendors')}
    </div>
  );
}
