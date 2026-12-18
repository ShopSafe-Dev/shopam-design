'use client';

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, ShoppingBag, Video, X } from 'lucide-react';
import { productsService } from '@/lib/api';
import type { ProductService } from '@/lib/api';
import { STORY_MAX_SECONDS, storiesApi, type Story } from '@/lib/api/stories';
import { VIDEO_TYPES, inspectVideo } from '@/lib/feed/video';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO = 10 * 1024 * 1024;
const MAX_VIDEO = 150 * 1024 * 1024;

/** "Add to your story": one photo or one video (up to 60 s), optional caption and one tagged product. */
export default function StoryComposer({ onClose, onCreated }: { onClose: () => void; onCreated: (s: Story) => void }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [video, setVideo] = useState<{ file: File; poster: Blob | null } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [products, setProducts] = useState<ProductService[] | null>(null);
  const [productId, setProductId] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    productsService.getMyProducts().then((r) => setProducts(Array.isArray(r) ? r : [])).catch(() => setProducts([]));
  }, []);

  const pickPhoto = (f?: File) => {
    setError('');
    if (!f) return;
    if (!PHOTO_TYPES.includes(f.type)) return setError('Use a JPEG, PNG or WebP photo.');
    if (f.size > MAX_PHOTO) return setError('That photo is over 10 MB.');
    setVideo(null);
    setPhoto(f);
    setPreview(URL.createObjectURL(f));
  };

  const pickVideo = async (f?: File) => {
    setError('');
    if (!f) return;
    if (!VIDEO_TYPES.includes(f.type)) return setError('Use an MP4, MOV or WebM video.');
    if (f.size > MAX_VIDEO) return setError('That video is over 150 MB.');
    try {
      const info = await inspectVideo(f);
      if (info.seconds > STORY_MAX_SECONDS + 0.5) {
        if (videoRef.current) videoRef.current.value = '';
        return setError(`Story videos can be at most ${STORY_MAX_SECONDS} seconds. Trim it and try again.`);
      }
      setPhoto(null);
      setVideo({ file: f, poster: info.poster });
      setPreview(URL.createObjectURL(f));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const share = async () => {
    if (busy || (!photo && !video)) return;
    setBusy(true);
    setError('');
    try {
      if (video) setProgress(0);
      const s = await storiesApi.create({
        photo,
        video: video?.file,
        poster: video?.poster,
        caption: caption.trim(),
        productId: productId || null,
        onProgress: setProgress,
      });
      onCreated(s);
      onClose();
    } catch (e) {
      const err = e as { response?: { data?: { error?: string } }; message?: string };
      setError(err.response?.data?.error ?? err.message ?? 'Could not share the story. Try again.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 sm:items-center" role="dialog" aria-label="Add to your story">
      <div className="w-full max-w-md rounded-t-2xl bg-white p-4 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">Add to your story</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="mb-3 text-xs text-slate-600">Shows for 24 hours at the top of the feed and on your shop page.</p>

        {preview ? (
          <div className="relative mx-auto mb-3 aspect-[9/16] max-h-[50vh] overflow-hidden rounded-xl bg-black">
            {video ? (
              <video src={preview} muted playsInline controls className="h-full w-full object-contain" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Selected" className="h-full w-full object-contain" />
            )}
            {progress !== null && (
              <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/30">
                <div className="h-full bg-white transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}
          </div>
        ) : (
          <div className="mb-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => photoRef.current?.click()} className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 py-8 text-sm font-semibold text-ink hover:border-ink">
              <ImagePlus size={22} /> Photo
            </button>
            <button type="button" onClick={() => videoRef.current?.click()} className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 py-8 text-sm font-semibold text-ink hover:border-ink">
              <Video size={22} /> Video (max {STORY_MAX_SECONDS}s)
            </button>
          </div>
        )}
        <input ref={photoRef} type="file" accept={PHOTO_TYPES.join(',')} className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        <input ref={videoRef} type="file" accept={VIDEO_TYPES.join(',')} className="hidden" onChange={(e) => pickVideo(e.target.files?.[0])} />

        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value.slice(0, 300))}
          placeholder="Add a caption (optional)"
          className="mb-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base outline-none focus:border-ink sm:text-sm"
        />
        <label className="mb-3 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
          <ShoppingBag size={16} className="text-slate-500" />
          <select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full bg-transparent text-base outline-none sm:text-sm">
            <option value="">{products === null ? 'Loading products…' : 'Tag a product (optional)'}</option>
            {(products ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </label>

        {error && <p role="alert" className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">{error}</p>}
        <div className="flex gap-2">
          {preview && (
            <button type="button" onClick={() => { setPhoto(null); setVideo(null); setPreview(null); }} className="rounded-full border border-slate-200 px-4 py-2.5 text-sm font-semibold text-ink">
              Change
            </button>
          )}
          <button type="button" onClick={share} disabled={busy || !preview} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-ink py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {busy && <Loader2 size={16} className="animate-spin" />}
            {busy ? (progress !== null && progress < 100 ? `Uploading ${progress}%` : 'Sharing…') : 'Share to story'}
          </button>
        </div>
      </div>
    </div>
  );
}
