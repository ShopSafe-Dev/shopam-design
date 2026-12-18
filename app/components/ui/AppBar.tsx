'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import AppHeader from '@/app/components/AppHeader';
import { HeaderSearchButton } from '@/app/components/search/HeaderSearch';


export default function AppBar({
  title,
  backHref,
  showBack = true,
  action,
}: {
  title: string;
  backHref?: string;
  showBack?: boolean;
  action?: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <>
    {/* Desktop: the full site header (Feed, Products, Vendors, search, cart, chats) so no page is a dead end.
        Phones get the same sections from the bottom navigation. */}
    <div className="hidden md:block">
      <AppHeader />
    </div>
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 backdrop-blur md:static">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3.5 sm:px-6">
        {showBack && (
          <button
            onClick={() => (backHref ? router.push(backHref) : router.back())}
            aria-label="Back"
            className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft size={20} />
          </button>
        )}
        <h1 className={`min-w-0 flex-1 truncate text-base font-bold text-ink ${!showBack ? 'pl-1' : ''}`}>
          {title}
        </h1>
        {action}
        {/* Phones: search from every screen (desktop has it in AppHeader above). */}
        <HeaderSearchButton className="md:hidden" />
      </div>
    </header>
    </>
  );
}
