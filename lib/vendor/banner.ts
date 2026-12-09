import apiClient from '@/lib/api/config';

/** Same rules as the backend (accounts/banner_views.py). Checked in the browser first for an instant answer. */
export const BANNER_RULES = {
  minWidth: 1200,
  minHeight: 300,
  minRatio: 2.5,
  maxRatio: 4.5,
  maxBytes: 8 * 1024 * 1024,
  types: ['image/jpeg', 'image/png', 'image/webp'],
  hint: 'At least 1200 x 300, about 3 times as wide as tall (1500 x 500 is ideal). JPEG, PNG or WebP, up to 8 MB.',
};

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

/** '' when the file is fine, otherwise the message to show. */
export async function checkBanner(f: File): Promise<string> {
  const r = BANNER_RULES;
  if (!r.types.includes(f.type)) return 'Use a JPEG, PNG or WebP image.';
  if (f.size > r.maxBytes) return 'The banner must be 8 MB or smaller.';
  try {
    const { width, height } = await imageSize(f);
    if (width < r.minWidth || height < r.minHeight) {
      return `This image is ${width} x ${height}. It must be at least ${r.minWidth} x ${r.minHeight} (1500 x 500 is ideal).`;
    }
    const ratio = width / height;
    if (ratio < r.minRatio || ratio > r.maxRatio) {
      return `This image is ${width} x ${height}. Use a wide image about 3 times as wide as it is tall, like 1500 x 500.`;
    }
  } catch (e) {
    return (e as Error).message;
  }
  return '';
}

function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { banner?: string[]; error?: string } } })?.response?.data;
  return data?.banner?.[0] || data?.error || fallback;
}

export async function uploadBanner(f: File): Promise<void> {
  const form = new FormData();
  form.append('banner', f);
  try {
    await apiClient.post('/api/accounts/vendor/banner', form);
  } catch (e) {
    throw new Error(apiError(e, 'Could not upload the banner.'));
  }
}

export async function removeBanner(): Promise<void> {
  try {
    await apiClient.delete('/api/accounts/vendor/banner');
  } catch (e) {
    throw new Error(apiError(e, 'Could not remove the banner.'));
  }
}
