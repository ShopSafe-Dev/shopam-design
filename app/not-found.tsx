import Link from 'next/link';
import ShopSafeLogo from './components/ui/ShopSafeLogo';

export const metadata = { title: 'Page not found | ShopSafeNG' };

/** Shown for any address that does not exist (old links, typos). */
export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-6 text-center">
      <Link href="/" aria-label="ShopSafeNG home">
        <ShopSafeLogo height={34} />
      </Link>
      <p className="mt-10 text-6xl font-black tracking-tight text-ink">404</p>
      <h1 className="mt-3 text-xl font-bold text-ink">We can&apos;t find that page</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600">The link may be old or mistyped. These will get you back on track:</p>
      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
        <Link href="/feed" className="rounded-full bg-ink py-3 text-sm font-bold text-white transition-colors hover:bg-[#FA3728]">
          Go to the feed
        </Link>
        <Link href="/explore" className="rounded-full border border-slate-200 bg-white py-3 text-sm font-bold text-ink transition-colors hover:border-ink">
          Browse products
        </Link>
        <Link href="/support" className="py-2 text-sm font-semibold text-slate-600 hover:text-ink">
          Help &amp; support
        </Link>
      </div>
    </main>
  );
}
