'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import ShopSafeLogo from './components/ui/ShopSafeLogo';

/** Shown when a page crashes. "Try again" re-renders the page without a full reload. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-6 text-center">
      <Link href="/" aria-label="ShopSafeNG home">
        <ShopSafeLogo height={34} />
      </Link>
      <h1 className="mt-10 text-xl font-bold text-ink">Something went wrong on this page</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600">Your orders and money are safe. Try again, or go back to the feed.</p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-ink py-3 text-sm font-bold text-white transition-colors hover:bg-[#FA3728]"
        >
          Try again
        </button>
        <Link href="/feed" className="rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-ink transition-colors hover:border-ink">
          Go to the feed
        </Link>
      </div>
      {error.digest && <p className="mt-6 text-[11px] text-slate-500">Reference: {error.digest}</p>}
    </main>
  );
}
