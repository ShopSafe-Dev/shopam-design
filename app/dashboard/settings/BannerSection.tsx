'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import apiClient from '@/lib/api/config';

/** Same rules as the backend (accounts/banner_views.py). Checked here first so the vendor gets an instant answer. */
const MIN_WIDTH = 1200;
const MIN_HEIGHT = 300;
const MIN_RATIO = 2.5;
const MAX_RATIO = 4.5;
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { banner?: string[]; error?: string } } })?.response?.data;
  return data?.banner?.[0] || data?.error || fallback;
}

function imageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error('This file is not a valid image.'));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/** Shop banner: the wide header image on the shop page and the shop cards. */
export default function BannerSection({ banner, onChanged }: { banner: string | null; onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (f: File | undefined) => {
    setError('');
    if (!f) return;
    if (!TYPES.includes(f.type)) return setError('Use a JPEG, PNG or WebP image.');
    if (f.size > MAX_BYTES) return setError('The banner must be 8 MB or smaller.');
    try {
      const { width, height } = await imageSize(f);
      if (width < MIN_WIDTH || height < MIN_HEIGHT) {
        return setError(`This image is ${width} x ${height}. It must be at least ${MIN_WIDTH} x ${MIN_HEIGHT} (1500 x 500 is ideal).`);
      }
      const ratio = width / height;
      if (ratio < MIN_RATIO || ratio > MAX_RATIO) {
        return setError(`This image is ${width} x ${height}. Use a wide image about 3 times as wide as it is tall, like 1500 x 500.`);
      }
    } catch (e) {
      return setError((e as Error).message);
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append('banner', f);
      await apiClient.post('/api/accounts/vendor/banner', form);
      onChanged();
    } catch (err) {
      setError(apiError(err, 'Could not upload the banner.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setError('');
    setBusy(true);
    try {
      await apiClient.delete('/api/accounts/vendor/banner');
      onChanged();
    } catch (err) {
      setError(apiError(err, 'Could not remove the banner.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="flex items-start gap-2 border-b border-slate-100 px-4 py-3">
        <ImagePlus size={16} className="mt-0.5 text-ink" />
        <div>
          <h3 className="text-sm font-bold text-ink">Banner</h3>
          <p className="mt-0.5 text-xs text-slate-600">
            The wide image at the top of your shop. At least 1200 x 300, about 3 times as wide as tall (1500 x 500 is
            ideal). JPEG, PNG or WebP, up to 8 MB.
          </p>
        </div>
      </div>
      <div className="space-y-3 px-4 py-4">
        <div className="aspect-[3/1] w-full overflow-hidden rounded-xl bg-gradient-to-r from-slate-100 to-slate-200">
          {banner ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={banner} alt="Shop banner" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs font-semibold text-slate-500">No banner yet</div>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:border-ink disabled:opacity-60"
          >
            {busy && <Loader2 size={13} className="animate-spin" />} {banner ? 'Change banner' : 'Upload banner'}
          </button>
          {banner && !busy && (
            <button type="button" onClick={remove} className="text-xs font-semibold text-slate-500 underline hover:text-red-600">
              Remove
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </section>
  );
}
