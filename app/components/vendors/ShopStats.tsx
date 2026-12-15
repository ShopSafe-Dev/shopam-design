import { Star } from 'lucide-react';
import { compactNumber } from '@/lib/format';

/**
 * A shop's public numbers: followers, orders fulfilled, rating out of 5.
 * Same block on the shop page, the vendor cards and the vendor's own dashboard.
 */
export default function ShopStats({
  followers,
  ordersFulfilled,
  rating,
  reviews,
  size = 'md',
}: {
  followers: number;
  ordersFulfilled: number;
  rating: number | null;
  reviews: number;
  size?: 'sm' | 'md';
}) {
  if (size === 'sm') {
    return (
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-slate-600">
        <span><b className="text-ink">{compactNumber(followers)}</b> {followers === 1 ? 'follower' : 'followers'}</span>
        <span aria-hidden>·</span>
        <span><b className="text-ink">{compactNumber(ordersFulfilled)}</b> orders</span>
        {reviews > 0 && rating != null && (
          <>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-0.5">
              <Star size={11} className="fill-gold text-gold" />
              <b className="text-ink">{rating.toFixed(1)}</b>
            </span>
          </>
        )}
      </p>
    );
  }
  const cell = 'flex flex-col items-center px-4';
  return (
    <div className="flex items-stretch divide-x divide-slate-200 rounded-2xl border border-slate-200/80 bg-white py-3">
      <div className={cell}>
        <span className="text-lg font-black text-ink">{compactNumber(followers)}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{followers === 1 ? 'Follower' : 'Followers'}</span>
      </div>
      <div className={cell}>
        <span className="text-lg font-black text-ink">{compactNumber(ordersFulfilled)}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Orders fulfilled</span>
      </div>
      <div className={cell}>
        <span className="inline-flex items-center gap-1 text-lg font-black text-ink">
          <Star size={15} className="fill-gold text-gold" />
          {reviews > 0 && rating != null ? `${rating.toFixed(1)}/5` : 'New'}
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {reviews > 0 ? `${compactNumber(reviews)} ${reviews === 1 ? 'review' : 'reviews'}` : 'No reviews yet'}
        </span>
      </div>
    </div>
  );
}
