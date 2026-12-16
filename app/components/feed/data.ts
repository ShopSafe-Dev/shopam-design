import { timeAgo } from '@/lib/format';

/** A product tagged on a post. */
export interface PostProduct {
  id: string;
  title: string;
  price: string;
  image: string | null;
  inStock: boolean;
  /** Variants or add-ons: the buyer has to choose, so the card opens the product page. */
  hasOptions: boolean;
}

/** Normalized post view-model shared by the Feed and vendor shop pages. */
export interface FeedPost {
  /** Post UUID. Curated fallback posts use ids starting with "demo-" and never call the API. */
  id: string;
  vendorName: string;
  /** The vendor's USER id (chat recipient). Missing on the curated fallback posts. */
  vendorUserId?: string;
  verified: boolean;
  followers?: number;
  timeAgo: string;
  /** ISO timestamp from the API. */
  createdAt?: string;
  /** Photo URL; for a video, the original file (fallback when there is no stream). */
  image: string;
  /** Picture to show in lists and grids: the photo, or the video's thumbnail ('' if none). */
  thumbnail?: string;
  /** 'image', 'video' or 'none' (text-only post). */
  mediaType?: 'image' | 'video' | 'none';
  /** Video: adaptive HLS stream (empty while processing), poster image and processing status. */
  videoHls?: string;
  videoPoster?: string;
  videoStatus?: 'ready' | 'processing' | 'failed';
  /** Shop logo (or the vendor's profile picture), signed; empty -> show the initial. */
  vendorLogo?: string;
  caption: string;
  likes: number;
  comments: number;
  tags: string[];
  isLiked?: boolean;
  isSaved?: boolean;
  shares?: number;
  /** Id of MY like on this post (to unlike). */
  myLikeId?: string | null;
  /** VendorProfile id, the target of follow. */
  vendorProfileId?: string | null;
  isFollowing?: boolean;
  myFollowId?: string | null;
  /** Products the vendor tagged on this post. */
  products?: PostProduct[];
}

export const isDemoPost = (p: { id: string }) => p.id.startsWith('demo-');

/** Map an API `Post` into the normalized feed view-model. */
export function toFeedPost(raw: any): FeedPost {
  const vendor = raw?.vendor ?? {};
  const name =
    raw?.vendor_name ||
    vendor?.shop_name ||
    vendor?.business_name ||
    [vendor?.first_name, vendor?.last_name].filter(Boolean).join(' ') ||
    vendor?.username ||
    'ShopSafeNG vendor';
  const media = Array.isArray(raw?.media) ? raw.media : [];
  const first = media[0];
  const image = typeof first === 'string' ? first : first?.image_url || first?.url || '';
  const items = Array.isArray(raw?.media_items) ? raw.media_items : [];
  const firstItem = items[0];
  const isVideo = firstItem ? firstItem.kind === 'video' : /\.(mp4|mov|webm|m4v)$/i.test(image.split('?')[0] || '');

  return {
    id: String(raw?.id ?? ''),
    vendorName: name,
    vendorUserId: typeof vendor?.id === 'string' ? vendor.id : undefined,
    verified: Boolean(vendor?.is_verified ?? vendor?.is_vendor ?? false),
    followers: undefined,
    timeAgo: raw?.created_at ? timeAgo(raw.created_at) : '',
    createdAt: raw?.created_at ?? undefined,
    image: isVideo ? firstItem?.url || image : image,
    thumbnail: isVideo ? firstItem?.poster || '' : image,
    mediaType: image || firstItem ? (isVideo ? 'video' : 'image') : 'none',
    videoHls: isVideo ? firstItem?.hls || '' : '',
    videoPoster: isVideo ? firstItem?.poster || '' : '',
    videoStatus: isVideo ? firstItem?.status || 'ready' : undefined,
    vendorLogo: typeof raw?.vendor_logo === 'string' ? raw.vendor_logo : '',
    caption: raw?.caption ?? '',
    likes: Number(raw?.likes_count) || 0,
    comments: Number(raw?.comments_count) || 0,
    tags: Array.isArray(raw?.tags) ? raw.tags : [],
    isLiked: Boolean(raw?.is_liked),
    isSaved: Boolean(raw?.is_saved),
    shares: Number(raw?.shares_count) || 0,
    myLikeId: raw?.my_like_id ?? null,
    vendorProfileId: raw?.vendor_profile_id ?? null,
    isFollowing: Boolean(raw?.is_following_vendor),
    myFollowId: raw?.my_follow_id ?? null,
    products: Array.isArray(raw?.products)
      ? raw.products.map((p: any) => ({
          id: String(p.id),
          title: String(p.title ?? ''),
          price: String(p.price ?? '0'),
          image: typeof p.image === 'string' ? p.image : null,
          inStock: p.in_stock !== false,
          hasOptions: !!p.has_options,
        }))
      : [],
  };
}
