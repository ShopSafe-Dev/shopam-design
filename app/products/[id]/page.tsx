'use client';

import { notifyCartUpdated } from '@/lib/api/cart';
import { useEffect, useState } from 'react';
import { useLiveRefresh } from '@/lib/live/useLiveRefresh';
import { useParams, useRouter } from 'next/navigation';
import { useUser } from '@/lib/auth/useUser';
import { quickOrder, quickOrderError } from '@/lib/orders/quickOrder';
import { savedApi } from '@/lib/api/saved';
import ReportModal from '@/app/components/trust/ReportModal';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart,
  Share2,
  Shield,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  ArrowLeft,
  Loader2,
  Zap,
  Flag,
  Star,
  User,
} from 'lucide-react';
import { productsService, cartService, reviewsService } from '@/lib/api';
import type { AddOn, ProductService, ProductVariant, Review } from '@/lib/api/types';
import AppHeader from '../../components/AppHeader';
import ProductCard from '../../explore/components/ProductCard';
import BottomNav from '../../components/BottomNav';
import { withVat } from '@/lib/format';

/* ── Helpers ─────────────────────────────────────────────── */

function timeAgo(iso: string) {
  const then = new Date(iso).getTime();
  if (!then) return '';
  const diff = Date.now() - then;
  const day = 86_400_000;
  if (diff < 3_600_000) return 'Just now';
  if (diff < day) return `${Math.floor(diff / 3_600_000)}h ago`;
  const days = Math.floor(diff / day);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return new Date(iso).toLocaleDateString();
}

function reviewerOf(review: any): { name: string; initial: string } {
  if (review?.reviewer_name) {
    return { name: review.reviewer_name, initial: review.reviewer_name[0].toUpperCase() };
  }
  const c = review?.customer_details ?? review?.customer;
  if (c && typeof c === 'object') {
    const first = c.first_name || c.username || '';
    const last = c.last_name || '';
    const name = [first, last].filter(Boolean).join(' ') || 'Verified buyer';
    return { name, initial: (first?.[0] || last?.[0] || 'V').toUpperCase() };
  }
  return { name: 'Verified buyer', initial: 'V' };
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={i <= Math.round(value) ? 'fill-gold text-gold' : 'text-slate-300'}
        />
      ))}
    </span>
  );
}

function Section({
  id,
  title,
  open,
  onToggle,
  children,
}: {
  id?: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="border-t border-slate-200/80">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-4 text-left"
      >
        <span className="text-base font-bold tracking-tight text-ink sm:text-lg">{title}</span>
        <ChevronDown
          size={18}
          className={`shrink-0 text-slate-400 transition-transform duration-300 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────── */

export default function ProductDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [product, setProduct] = useState<ProductService | null>(null);
  const [shareNote, setShareNote] = useState('');
  const [relatedProducts, setRelatedProducts] = useState<ProductService[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [quickOrdering, setQuickOrdering] = useState(false);
  const router = useRouter();
  const { user } = useUser();
  const [variantId, setVariantId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [cartError, setCartError] = useState('');
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [openSections, setOpenSections] = useState({ description: true, reviews: true });

  const toggleSection = (key: 'description' | 'reviews') =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');

    reviewsService
      .getReviews(id)
      .then((data) => active && setReviews(Array.isArray(data) ? data : []))
      .catch(() => {});

    productsService
      .getProduct(id)
      .then((data) => {
        if (!active) return;
        setProduct(data);
        setIsSaved(Boolean(data.is_saved));
        return productsService
          .getProducts({ vendor: data.owner, page_size: 5 })
          .then((res) => {
            if (active) {
              setRelatedProducts(res.results.filter((p) => p.id !== id).slice(0, 4));
            }
          })
          .catch(() => {});
      })
      .catch(() => active && setError('Failed to load product. Please try again.'))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [id]);

  // Stock, price and options can change while the page is open.
  useLiveRefresh(
    async () => {
      if (!id) return;
      setProduct(await productsService.getProduct(id));
    },
    { enabled: !loading && !!product, interval: 45_000, topics: ['product'] }
  );

  const addToCart = async (item: ProductService, qty = 1, opts?: { variant?: ProductVariant | null; addons?: AddOn[] }) => {
    await cartService.addToCart({
      product_id: item.id,
      quantity: qty,
      product: item,
      variant_id: opts?.variant?.id ?? null,
      variantDetails: opts?.variant ?? null,
      addon_ids: (opts?.addons ?? []).map((a) => a.id),
      addonDetails: opts?.addons ?? [],
    });
    notifyCartUpdated();
  };

  const handleAddToCart = async () => {
    if (!product) return;
    const variants = product.variants ?? [];
    const variant = variants.find((v) => v.id === variantId) ?? null;
    if (variants.length && !variant) {
      setCartError('Choose an option first.');
      return;
    }
    if (variant && !variant.in_stock) {
      setCartError('That option is out of stock.');
      return;
    }
    setCartError('');
    setIsAddingToCart(true);
    try {
      await addToCart(product, quantity, { variant, addons: product.addons.filter((a) => addonIds.includes(a.id)) });
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 2500);
    } catch (err) {
      const data = (err as { response?: { data?: { error?: string } } })?.response?.data;
      setCartError(data?.error ?? 'Could not add to cart. Try again.');
    } finally {
      setIsAddingToCart(false);
    }
  };

  // Save (wishlist): optimistic, rolled back if the server refuses. Signed-out shoppers are sent to sign in.
  const toggleSave = async () => {
    if (!product) return;
    if (!user) {
      router.push(`/auth/signin?next=${encodeURIComponent(`/products/${product.id}`)}`);
      return;
    }
    const next = !isSaved;
    setIsSaved(next);
    try {
      if (next) await savedApi.save('product', product.id);
      else await savedApi.unsave('product', product.id);
    } catch {
      setIsSaved(!next);
    }
  };

  // Quick order: the chosen option, add-ons and quantity, ordered straight away (opens the order page).
  const handleQuickOrder = async () => {
    if (!product) return;
    if (!user) {
      router.push(`/auth/signin?next=${encodeURIComponent(`/products/${product.id}`)}`);
      return;
    }
    const variants = product.variants ?? [];
    const variant = variants.find((v) => v.id === variantId) ?? null;
    if (variants.length && !variant) {
      setCartError('Choose an option first.');
      return;
    }
    if (variant && !variant.in_stock) {
      setCartError('That option is out of stock.');
      return;
    }
    setCartError('');
    setQuickOrdering(true);
    try {
      const orderId = await quickOrder({ productId: product.id, quantity, variantId: variant?.id ?? null, addonIds });
      router.push(`/chats/${orderId}`);
    } catch (err) {
      setCartError(quickOrderError(err));
      setQuickOrdering(false);
    }
  };

  /* ── Loading ── */
  if (loading) {
    return (
      <div className="min-h-screen bg-canvas">
        <AppHeader />
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8">
          <div className="grid animate-pulse grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-7">
              <div className="aspect-square w-full rounded-3xl bg-slate-100" />
            </div>
            <div className="space-y-4 lg:col-span-5">
              <div className="h-4 w-32 rounded bg-slate-100" />
              <div className="h-9 w-3/4 rounded bg-slate-100" />
              <div className="h-5 w-28 rounded bg-slate-100" />
              <div className="h-9 w-40 rounded bg-slate-100" />
              <div className="h-12 w-full rounded-full bg-slate-100" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ── Error ── */
  if (error || !product) {
    return (
      <div className="min-h-screen bg-canvas">
        <AppHeader />
        <div className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="text-center">
            <p className="mb-4 text-slate-500">{error || 'Product not found.'}</p>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-black"
            >
              <ArrowLeft size={16} />
              Back to Products
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ── Derived data ── */
  // A selected variant's own pictures come first in the gallery.
  const variantPics = (product.variants ?? []).find((v) => v.id === variantId)?.images ?? [];
  const images = [...variantPics, ...(product.images ?? [])];
  const variants = product.variants ?? [];
  const selectedVariant = variants.find((v) => v.id === variantId) ?? null;
  const selectedAddons = product.addons.filter((a) => addonIds.includes(a.id));
  const basePrice = selectedVariant?.price_override != null ? parseFloat(selectedVariant.price_override) : parseFloat(product.price) || 0;
  // What the buyer pays (VAT added when the vendor's price excludes it), matching the cart and checkout.
  const price =
    withVat(basePrice, product) +
    selectedAddons.reduce((sum, a) => sum + withVat(parseFloat(a.price) || 0, { tax_inclusive: a.tax_inclusive, vat_rate: product.vat_rate }), 0);
  const vatPercent = product.vat_rate ? Math.round(Number(product.vat_rate) * 1000) / 10 : 0;
  // Attribute names across variants (size, color, ...) so we can show one picker row per attribute.
  const attrNames = Array.from(new Set(variants.flatMap((v) => Object.keys(v.attributes ?? {}))));
  const pickAttr = (name: string, value: string) => {
    const current = selectedVariant?.attributes ?? {};
    const want = { ...current, [name]: value };
    const exact = variants.find((v) => attrNames.every((n) => (want[n] ?? '') === (v.attributes?.[n] ?? '')));
    const partial = variants.find((v) => v.attributes?.[name] === value && Object.entries(current).every(([k, val]) => k === name || v.attributes?.[k] === val));
    const next = exact ?? partial ?? variants.find((v) => v.attributes?.[name] === value);
    setVariantId(next?.id ?? null);
    setSelectedImage(0);
    setCartError('');
  };
  const mainImageUrl = images[selectedImage]?.image_url ?? null;
  const ratingCount = reviews.length || parseInt(product.review_count || '0', 10) || 0;
  const rating =
    parseFloat(product.average_rating) ||
    (reviews.length ? reviews.reduce((s, r) => s + (r.rating || 0), 0) / reviews.length : 0);
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => Math.round(r.rating) === star).length,
  }));
  const maxDistribution = Math.max(1, ...distribution.map((d) => d.count));
  const visibleReviews = showAllReviews ? reviews : reviews.slice(0, 4);
  const vendorInitial = (product.owner_name || 'S').charAt(0).toUpperCase();

  const goPrev = () => setSelectedImage((i) => (i - 1 + images.length) % images.length);
  const goNext = () => setSelectedImage((i) => (i + 1) % images.length);

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink antialiased">
      <AppHeader />

      <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8">
        {/* Back / actions toolbar */}
        <div className="mb-5 flex items-center justify-between">
          <Link
            href="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-ink"
          >
            <ArrowLeft size={16} />
            Back to products
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void toggleSave()}
              aria-label={isSaved ? 'Unsave' : 'Save'}
              aria-pressed={isSaved}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white transition-colors hover:border-slate-300"
            >
              <Heart
                size={17}
                className={isSaved ? 'fill-[#FA3728] text-[#FA3728]' : 'text-slate-600'}
              />
            </button>
            <button
              aria-label="Share"
              onClick={async () => {
                const url = window.location.href;
                try {
                  if (navigator.share) await navigator.share({ title: product?.title ?? 'ShopSafeNG', url });
                  else {
                    await navigator.clipboard.writeText(url);
                    setShareNote('Link copied');
                    setTimeout(() => setShareNote(''), 2000);
                  }
                } catch {
                  /* closed the share sheet */
                }
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300"
            >
              <Share2 size={17} />
            </button>
            {shareNote && <span role="status" className="self-center text-xs font-semibold text-slate-600">{shareNote}</span>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          {/* ── Gallery ── */}
          <div className="lg:col-span-7">
            <div className="flex gap-3 sm:gap-4">
              {/* Vertical thumbnails (desktop) */}
              {images.length > 1 && (
                <div className="hidden w-16 shrink-0 flex-col gap-2.5 sm:flex lg:w-20">
                  {images.map((img, index) => (
                    <button
                      key={img.id}
                      onClick={() => setSelectedImage(index)}
                      aria-label={`View image ${index + 1}`}
                      className={`aspect-square w-full overflow-hidden rounded-xl bg-slate-50 ring-1 transition-all ${
                        selectedImage === index
                          ? 'ring-2 ring-ink'
                          : 'ring-slate-200 hover:ring-slate-300'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.image_url}
                        alt={`${product.title} ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Main image */}
              <div className="relative min-w-0 flex-1">
                {/* Tablets: a wider, shorter picture so the price and Add to cart show without scrolling. */}
                <div
                  className={`relative w-full overflow-hidden rounded-3xl bg-slate-50 ring-1 ring-slate-900/5 ${
                    mainImageUrl ? 'aspect-square md:aspect-[4/3] lg:aspect-square' : 'aspect-[16/9] lg:aspect-square'
                  }`}
                >
                  {mainImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mainImageUrl}
                      alt={product.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-slate-300">
                      <User size={48} />
                    </div>
                  )}
                </div>

                {images.length > 1 && (
                  <>
                    <button
                      onClick={goPrev}
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow-md ring-1 ring-slate-900/5 backdrop-blur transition-transform hover:scale-105 active:scale-95"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      onClick={goNext}
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow-md ring-1 ring-slate-900/5 backdrop-blur transition-transform hover:scale-105 active:scale-95"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Horizontal thumbnails (mobile) */}
            {images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar sm:hidden">
                {images.map((img, index) => (
                  <button
                    key={img.id}
                    onClick={() => setSelectedImage(index)}
                    aria-label={`View image ${index + 1}`}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-50 ring-1 transition-all ${
                      selectedImage === index ? 'ring-2 ring-ink' : 'ring-slate-200'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.image_url}
                      alt={`${product.title} ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Info + accordions ── */}
          <div className="lg:col-span-5">
            {/* Vendor */}
            <Link
              href={`/vendors/${product.owner}`}
              className="inline-flex items-center gap-2.5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">
                {vendorInitial}
              </span>
              <span className="text-sm font-semibold text-ink">{product.owner_name}</span>
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-trust text-[8px] font-bold text-white">
                ✓
              </span>
            </Link>

            {/* Title */}
            <h1 className="mt-4 font-bricolage text-2xl font-black leading-tight tracking-tight text-ink sm:text-3xl lg:text-[34px]">
              {product.title}
            </h1>

            {/* Rating */}
            {rating > 0 && (
              <button
                onClick={() => {
                  setOpenSections((p) => ({ ...p, reviews: true }));
                  document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-3 flex items-center gap-2 text-sm text-slate-500 transition-colors hover:text-ink"
              >
                <Stars value={rating} />
                <span className="font-medium text-ink">{rating.toFixed(1)}</span>
                <span className="text-slate-400">({ratingCount} reviews)</span>
              </button>
            )}

            {/* Price */}
            <div className="mt-5">
              {product.sale?.percent != null && !product.sale.conditions && product.sale.kind === 'percent' ? (
                // A % sale applies to the whole price (variant and add-ons too); show it on what is selected.
                <span className="flex items-baseline gap-2">
                  <span className="text-3xl font-black tracking-tight text-[#FA3728]">
                    ₦{Math.round(price * (1 - product.sale.percent / 100)).toLocaleString()}
                  </span>
                  <span className="text-base text-slate-400 line-through">₦{Math.round(price).toLocaleString()}</span>
                </span>
              ) : (
                <span className="text-3xl font-black tracking-tight text-ink">
                  ₦{Math.round(price).toLocaleString()}
                </span>
              )}
              {product.sale && (
                <p className="mt-1.5 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  {product.sale.name}: {product.sale.label}
                  {product.sale.conditions ? ' (conditions apply)' : ''}
                  {product.sale.ends_at ? ` · ends ${new Date(product.sale.ends_at).toLocaleDateString()}` : ''}
                </p>
              )}
              <p className="mt-1.5 text-xs text-slate-500">
                {product.tax_inclusive || vatPercent ? `Includes ${vatPercent ? `${vatPercent}% ` : ''}VAT · ` : ''}Shipping calculated at checkout
              </p>
            </div>

            {/* Options (variants) */}
            {variants.length > 0 && (
              <div className="mt-5 space-y-4">
                {attrNames.map((name) => {
                  const values = Array.from(new Set(variants.map((v) => v.attributes?.[name]).filter((x): x is string => !!x)));
                  return (
                    <div key={name}>
                      <p className="mb-2 text-xs font-semibold capitalize text-slate-600">
                        {name}
                        {selectedVariant?.attributes?.[name] && <span className="ml-1.5 font-bold text-ink">{selectedVariant.attributes[name]}</span>}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {values.map((val) => {
                          const active = selectedVariant?.attributes?.[name] === val;
                          const anyInStock = variants.some((v) => v.attributes?.[name] === val && v.in_stock);
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => pickAttr(name, val)}
                              aria-pressed={active}
                              className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                                active ? 'border-ink bg-ink text-white' : anyInStock ? 'border-slate-200 text-ink hover:border-ink' : 'border-slate-200 text-slate-400 line-through'
                              }`}
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {selectedVariant && !selectedVariant.in_stock && (
                  <p className="text-xs font-semibold text-red-600">This option is out of stock.</p>
                )}
              </div>
            )}

            {/* Add-ons */}
            {product.addons.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold text-slate-600">Add-ons</p>
                <div className="space-y-2">
                  {product.addons.map((a) => {
                    const on = addonIds.includes(a.id);
                    return (
                      <label key={a.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${on ? 'border-ink bg-slate-50' : 'border-slate-200 hover:border-slate-300'}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => setAddonIds((ids) => (on ? ids.filter((x) => x !== a.id) : [...ids, a.id]))}
                          className="mt-1"
                        />
                        {a.images?.[0] && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={a.images[0].image_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink">{a.title}</span>
                          {a.description && <span className="block text-xs text-slate-500">{a.description}</span>}
                        </span>
                        <span className="shrink-0 text-sm font-bold text-ink">+₦{Math.round(withVat(parseFloat(a.price) || 0, { tax_inclusive: a.tax_inclusive, vat_rate: product.vat_rate })).toLocaleString()}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Add to cart */}
            <div className="mt-6 flex items-center gap-3">
              <div className="flex items-center rounded-full border border-slate-200 bg-white px-1.5 py-1.5">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
                >
                  <Minus size={16} />
                </button>
                <span className="w-8 text-center text-sm font-bold text-ink">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  aria-label="Increase quantity"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
                >
                  <Plus size={16} />
                </button>
              </div>

              <button
                onClick={handleAddToCart}
                disabled={isAddingToCart}
                className={`flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold text-white shadow-sm transition-all hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 sm:text-base ${
                  addedToCart ? 'bg-ink' : 'bg-ink hover:bg-[#FA3728]'
                }`}
              >
                {isAddingToCart && <Loader2 size={18} className="animate-spin" />}
                {isAddingToCart ? 'Adding…' : addedToCart ? 'Added to cart' : 'Add to cart'}
              </button>
            </div>

            <button
              onClick={handleQuickOrder}
              disabled={quickOrdering || isAddingToCart}
              className="mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-white text-sm font-bold text-ink transition-colors hover:border-[#FA3728] hover:text-[#FA3728] disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
            >
              {quickOrdering ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
              {quickOrdering ? 'Placing order…' : 'Quick order'}
            </button>

            {cartError && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{cartError}</p>}

            {/* Trust line */}
            <div className="mt-4 flex items-center gap-5 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <Shield size={14} className="text-ink" />
                Verified vendor
              </span>
              <button type="button" onClick={() => setReporting(true)} className="ml-auto flex items-center gap-1 text-slate-400 hover:text-red-600">
                <Flag size={13} /> Report
              </button>
            </div>
            {reporting && <ReportModal targetType="product" targetId={product.id} onClose={() => setReporting(false)} />}

            {/* Accordions — Description + Reviews only */}
            <div className="mt-8">
              {product.description && (
                <Section
                  title="Description"
                  open={openSections.description}
                  onToggle={() => toggleSection('description')}
                >
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {product.description}
                  </p>
                </Section>
              )}

              <Section
                id="reviews"
                title={`Reviews${ratingCount ? ` (${ratingCount})` : ''}`}
                open={openSections.reviews}
                onToggle={() => toggleSection('reviews')}
              >
                {reviews.length === 0 && ratingCount === 0 ? (
                  <p className="text-sm text-slate-500">
                    No reviews yet. Be the first to review this product.
                  </p>
                ) : (
                  <div>
                    {/* Summary */}
                    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                      <div className="shrink-0">
                        <div className="text-4xl font-black tracking-tight text-ink">
                          {rating.toFixed(1)}
                        </div>
                        <div className="mt-1">
                          <Stars value={rating} size={16} />
                        </div>
                        <div className="mt-1 text-xs text-slate-500">{ratingCount} ratings</div>
                      </div>

                      {reviews.length > 0 && (
                        <div className="flex-1 space-y-1.5">
                          {distribution.map(({ star, count }) => (
                            <div key={star} className="flex items-center gap-2">
                              <span className="w-3 text-xs text-slate-500">{star}</span>
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-ink transition-all"
                                  style={{ width: `${(count / maxDistribution) * 100}%` }}
                                />
                              </div>
                              <span className="w-5 text-right text-[11px] text-slate-500">
                                {count}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Review cards */}
                    {reviews.length > 0 && (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        {visibleReviews.map((review) => {
                          const { name, initial } = reviewerOf(review);
                          return (
                            <div
                              key={review.id}
                              className="rounded-2xl border border-slate-200/70 bg-white p-4"
                            >
                              <Stars value={review.rating} size={13} />
                              {review.comment && (
                                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                                  {review.comment}
                                </p>
                              )}
                              <div className="mt-3 flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                                  {initial}
                                </span>
                                <span className="text-xs font-semibold text-ink">{name}</span>
                                <span className="text-xs text-slate-500">
                                  · {timeAgo(review.created_at)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {reviews.length > 4 && (
                      <button
                        onClick={() => setShowAllReviews((v) => !v)}
                        className="mt-4 w-full rounded-full bg-slate-50 py-3 text-sm font-semibold text-ink transition-colors hover:bg-slate-100"
                      >
                        {showAllReviews ? 'Show fewer reviews' : `Read all ${reviews.length} reviews`}
                      </button>
                    )}
                  </div>
                )}
              </Section>
            </div>
          </div>
        </div>

        {/* Related products */}
        {relatedProducts.length > 0 && (
          <section className="mt-16 lg:mt-20">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <h2 className="font-bricolage text-xl font-black tracking-tight text-ink sm:text-2xl">
                  More from {product.owner_name}
                </h2>
                <p className="mt-1 text-sm text-slate-500">Explore the rest of this vendor&apos;s store</p>
              </div>
              <Link
                href={`/vendors/${product.owner}`}
                className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-ink transition-colors hover:text-[#FA3728] sm:inline-flex"
              >
                See all
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 lg:gap-4">
              {relatedProducts.map((related, index) => (
                <ProductCard
                  key={related.id}
                  product={related}
                  index={index}
                  onAddToCart={(item) => addToCart(item, 1)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <BottomNav />

      {/* Floating search pill (desktop) — mirrors the shop.app footer search */}
      <Link
        href="/explore"
        className="fixed bottom-6 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-4 rounded-full border border-slate-200 bg-white/90 py-2.5 pl-6 pr-2.5 shadow-[0_14px_45px_-14px_rgba(15,23,42,0.35)] backdrop-blur-xl transition-all hover:shadow-[0_18px_55px_-14px_rgba(15,23,42,0.4)] lg:flex"
      >
        <span className="text-sm text-slate-400">What are you shopping for today?</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
          <ArrowRight size={16} />
        </span>
      </Link>
    </div>
  );
}
