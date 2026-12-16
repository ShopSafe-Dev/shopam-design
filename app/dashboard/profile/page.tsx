'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, ImagePlus, Loader2, MapPin, Package, Pencil } from 'lucide-react';
import Link from 'next/link';
import { authService, productsService } from '@/lib/api';
import apiClient from '@/lib/api/config';
import { useVendorProfile } from '@/lib/vendor/useVendorProfile';
import BusinessCover from '@/app/components/BusinessCover';
import type { ProductService } from '@/lib/api';
import ProductCard from '@/app/explore/components/ProductCard';
import { BANNER_RULES, checkBanner, removeBanner, uploadBanner } from '@/lib/vendor/banner';

export default function VendorProfilePage() {
  const { vendor, loading: profileLoading, error: profileError, reload } = useVendorProfile();
  const profile = {
    name: vendor?.name ?? '',
    bio: vendor?.bio ?? '',
    category: vendor?.category ?? '',
    location: vendor?.address ?? '',
    logo: vendor?.logo ?? null,
    banner: vendor?.banner ?? null,
    cacVerified: !!vendor?.cacVerified,
  };
  const bannerInput = useRef<HTMLInputElement>(null);

  // Shop name (what buyers see). The registered business name is fixed and only used for verification.
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const saveName = async () => {
    const value = nameDraft.trim();
    if (value.length < 2) return setNameError('Shop name must be at least 2 characters.');
    setNameBusy(true);
    setNameError('');
    try {
      await apiClient.patch('/api/accounts/profile/vendor-update', { shop_name: value });
      setEditingName(false);
      reload();
    } catch (e) {
      const data = (e as { response?: { data?: { shop_name?: string[] | string; error?: string } } }).response?.data;
      const msg = Array.isArray(data?.shop_name) ? data?.shop_name[0] : data?.shop_name || data?.error;
      setNameError(msg || 'Could not save the shop name.');
    } finally {
      setNameBusy(false);
    }
  };
  const [bannerBusy, setBannerBusy] = useState(false);
  const [bannerError, setBannerError] = useState('');

  async function onBannerPicked(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBannerError('');
    const problem = await checkBanner(f);
    if (problem) return setBannerError(problem);
    setBannerBusy(true);
    try {
      await uploadBanner(f);
      reload();
    } catch (err) {
      setBannerError((err as Error).message);
    } finally {
      setBannerBusy(false);
    }
  }

  async function onBannerRemove() {
    setBannerError('');
    setBannerBusy(true);
    try {
      await removeBanner();
      reload();
    } catch (err) {
      setBannerError((err as Error).message);
    } finally {
      setBannerBusy(false);
    }
  }
  const [products, setProducts] = useState<ProductService[]>([]);
  const logoInput = useRef<HTMLInputElement>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState('');

  async function onLogoPicked(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setLogoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return setLogoError('Use a JPEG, PNG or WebP image.');
    if (f.size > 5 * 1024 * 1024) return setLogoError('Logo must be 5MB or smaller.');
    setLogoBusy(true);
    try {
      await authService.uploadVendorLogo(f);
      reload();
    } catch (err: any) {
      setLogoError(err?.response?.data?.logo?.[0] ?? err?.response?.data?.error ?? 'Could not upload the logo.');
    } finally {
      setLogoBusy(false);
    }
  }

  async function onLogoRemove() {
    setLogoError('');
    setLogoBusy(true);
    try {
      await authService.removeVendorLogo();
      reload();
    } catch {
      setLogoError('Could not remove the logo.');
    } finally {
      setLogoBusy(false);
    }
  }

  useEffect(() => {
    productsService.getMyProducts().then((r) => setProducts(Array.isArray(r) ? r : [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      {/* Banner + identity. Logo and banner are changed right here; the rest of the details in Settings. */}
      {profileError ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {profileError}
          <button onClick={reload} className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-red-600 ring-1 ring-red-200">Retry</button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white">
          <div className="relative">
            {profileLoading ? (
              <div className="h-40 animate-pulse bg-slate-100 sm:h-56" />
            ) : profile.banner ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.banner} alt={`${profile.name} banner`} className="h-40 w-full object-cover sm:h-56" />
            ) : (
              <BusinessCover name={profile.name} showName={false} className="h-40 sm:h-56" />
            )}
            {!profileLoading && (
              <div className="absolute right-3 top-3 flex items-center gap-2">
                {profile.banner && !bannerBusy && (
                  <button
                    type="button"
                    onClick={onBannerRemove}
                    className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur hover:text-red-600"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => bannerInput.current?.click()}
                  disabled={bannerBusy}
                  title={BANNER_RULES.hint}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-ink shadow-sm backdrop-blur hover:bg-white disabled:opacity-60"
                >
                  {bannerBusy ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
                  {profile.banner ? 'Change banner' : 'Add banner'}
                </button>
              </div>
            )}
            <input ref={bannerInput} type="file" accept={BANNER_RULES.types.join(',')} className="hidden" onChange={onBannerPicked} />
          </div>
          {bannerError && (
            <p role="alert" className="mx-4 mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:mx-6">
              {bannerError} <span className="text-red-600/80">{BANNER_RULES.hint}</span>
            </p>
          )}
          <div className="relative px-4 pb-4 sm:px-6">
            <div className="relative -mt-12 h-24 w-24 sm:-mt-14 sm:h-28 sm:w-28">
              <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-ink text-2xl font-black text-white shadow-md">
                {profile.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.logo} alt={`${profile.name} logo`} className="h-full w-full object-cover" />
                ) : (
                  (profile.name || ' ').charAt(0).toUpperCase()
                )}
              </div>
              <button
                type="button"
                onClick={() => logoInput.current?.click()}
                disabled={logoBusy}
                aria-label="Change logo"
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink shadow ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"
              >
                {logoBusy ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              </button>
              <input ref={logoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onLogoPicked} />
            </div>
            {(logoError || profile.logo) && (
              <p className="mt-2 text-xs">
                {logoError && <span className="font-medium text-red-600">{logoError} </span>}
                {profile.logo && !logoBusy && (
                  <button type="button" onClick={onLogoRemove} className="font-semibold text-slate-500 underline hover:text-red-600">Remove logo</button>
                )}
              </p>
            )}
            <div className="mt-3 flex items-center gap-2">
              {profileLoading ? (
                <div className="h-7 w-44 animate-pulse rounded bg-slate-100" />
              ) : editingName ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    autoFocus
                    value={nameDraft}
                    maxLength={80}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') void saveName(); if (e.key === 'Escape') setEditingName(false); }}
                    aria-label="Shop name"
                    className="w-64 rounded-xl border border-slate-300 px-3 py-1.5 text-base font-bold text-ink outline-none focus:border-ink"
                  />
                  <button type="button" onClick={() => void saveName()} disabled={nameBusy}
                    className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-60">
                    {nameBusy ? 'Saving…' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setEditingName(false); setNameError(''); }}
                    className="text-xs font-semibold text-slate-600">Cancel</button>
                </div>
              ) : (
                <>
                  <h2 className="font-bricolage text-2xl font-black tracking-tight text-ink">{profile.name || 'Unnamed shop'}</h2>
                  <button type="button" aria-label="Edit shop name" onClick={() => { setNameDraft(profile.name); setEditingName(true); }}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-ink">
                    <Pencil size={14} />
                  </button>
                </>
              )}
              {profile.cacVerified && <span title="CAC verified" className="flex h-5 w-5 items-center justify-center rounded-full bg-trust text-[10px] font-bold text-white">✓</span>}
            </div>
            {nameError && <p role="alert" className="mt-1 text-xs font-medium text-red-600">{nameError}</p>}
            {vendor?.businessName && vendor.businessName !== profile.name && (
              <p className="mt-0.5 text-xs text-slate-500">Registered as {vendor.businessName} (for verification only, buyers don&apos;t see it)</p>
            )}
            {(profile.category || profile.location) && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                <MapPin size={14} /> {[profile.category, profile.location].filter(Boolean).join(' • ')}
              </p>
            )}
            {profile.bio && <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">{profile.bio}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-sm">
              <span><span className="font-black text-ink">{products.length}</span> <span className="text-slate-600">products</span></span>
              <Link href="/dashboard/posts" className="font-semibold text-slate-600 hover:text-[#FA3728]">View your posts</Link>
            </div>
          </div>
        </div>
      )}

      <section>
          <div className="mb-4 flex items-center justify-end">
            <Link href="/dashboard/products" className="flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#FA3728]">
              <Package size={15} /> Add product
            </Link>
          </div>
          {products.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No products yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {products.map((p, i) => (
                <ProductCard key={p.id} product={p} index={i} onAddToCart={() => {}} />
              ))}
            </div>
          )}
      </section>
    </div>
  );
}
