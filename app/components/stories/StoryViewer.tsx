'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Eye, Flag, Loader2, ShoppingBag, Trash2, X } from 'lucide-react';
import HlsVideo from '@/app/components/feed/HlsVideo';
import ReportModal from '@/app/components/trust/ReportModal';
import { storiesApi, type StoryGroup, type StoryViewer as Viewer } from '@/lib/api/stories';
import { money } from '@/lib/order-steps';

const PHOTO_MS = 5000;

function ago(iso: string) {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h`;
}

/**
 * Full-screen story player. Tap right / left to move, hold to pause. Photos last 5 s, videos play to the end.
 * Moves on to the next shop's stories when one shop's run ends. Signed-in viewers are marked as having seen it.
 */
export default function StoryViewer({
  groups,
  startGroup,
  signedIn,
  onClose,
  onSeen,
  onDeleted,
}: {
  groups: StoryGroup[];
  startGroup: number;
  signedIn: boolean;
  onClose: () => void;
  onSeen?: (storyId: string) => void;
  onDeleted?: (storyId: string) => void;
}) {
  const [g, setG] = useState(startGroup);
  const group = groups[g];
  const firstUnseen = useCallback((gr?: StoryGroup) => Math.max(0, gr?.stories.findIndex((s) => !s.seen) ?? 0), []);
  const [i, setI] = useState(() => firstUnseen(groups[startGroup]));
  const story = group?.stories[i];
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [viewers, setViewers] = useState<{ count: number; results: Viewer[] } | null>(null);
  const [showViewers, setShowViewers] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const started = useRef(0);
  const elapsed = useRef(0);

  const next = useCallback(() => {
    if (!group) return onClose();
    if (i < group.stories.length - 1) setI(i + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setI(firstUnseen(groups[g + 1]));
    } else onClose();
  }, [g, i, group, groups, onClose, firstUnseen]);

  const prev = useCallback(() => {
    if (i > 0) setI(i - 1);
    else if (g > 0) {
      setG(g - 1);
      setI(0);
    }
  }, [g, i]);

  // Reset per story; mark seen.
  useEffect(() => {
    setProgress(0);
    elapsed.current = 0;
    started.current = Date.now();
    setViewers(null);
    setShowViewers(false);
    if (story && signedIn && !story.seen && !group?.is_mine) {
      story.seen = true;
      onSeen?.(story.id);
      storiesApi.markSeen(story.id).catch(() => undefined);
    }
    // Keyed on the id: marking seen gives the parent a new story object, which must not restart the story.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id, signedIn]);

  // Photo timer (videos advance on "ended").
  const holding = paused || showViewers || reporting;
  useEffect(() => {
    if (!story || story.kind !== 'image' || holding) return;
    started.current = Date.now() - elapsed.current;
    const t = setInterval(() => {
      elapsed.current = Date.now() - started.current;
      const p = Math.min(1, elapsed.current / PHOTO_MS);
      setProgress(p);
      if (p >= 1) {
        clearInterval(t);
        next();
      }
    }, 50);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id, story?.kind, holding, next]);

  // Keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onClose]);

  const openViewers = async () => {
    if (!story) return;
    setShowViewers(true);
    if (!viewers) setViewers(await storiesApi.viewers(story.id).catch(() => ({ count: story.views_count ?? 0, results: [] })));
  };

  const remove = async () => {
    if (!story || busy) return;
    setBusy(true);
    try {
      await storiesApi.remove(story.id);
      onDeleted?.(story.id);
      next();
    } finally {
      setBusy(false);
    }
  };

  if (!group || !story) return null;
  const shopHref = group.vendor.vendor_id ? `/vendors/${group.vendor.vendor_id}` : '#';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black" role="dialog" aria-label={`${group.vendor.name} story`}>
      <div className="relative h-full w-full max-w-md overflow-hidden bg-black sm:h-[92vh] sm:rounded-2xl">
        {/* Progress bars */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 p-2">
          {group.stories.map((s, k) => (
            <div key={s.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
              <div className="h-full bg-white" style={{ width: k < i ? '100%' : k === i ? `${progress * 100}%` : '0%' }} />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute inset-x-0 top-3 z-20 flex items-center gap-2 px-3 pt-2">
          <Link href={shopHref} className="flex min-w-0 items-center gap-2" onClick={onClose}>
            {group.vendor.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={group.vendor.logo} alt="" className="h-8 w-8 rounded-full object-cover ring-1 ring-white/40" />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold text-white">{group.vendor.name[0]}</span>
            )}
            <span className="truncate text-sm font-semibold text-white">{group.vendor.name}</span>
            <span className="text-xs text-white/70">{ago(story.created_at)}</span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            {!group.is_mine && signedIn && (
              <button type="button" onClick={() => setReporting(true)} aria-label="Report story" className="rounded-full p-2 text-white/80 hover:text-white">
                <Flag size={18} />
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-white">
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Media */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        >
          {story.kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={story.url} alt={story.caption || 'Story'} className="max-h-full w-full object-contain" />
          ) : (
            <StoryVideo key={story.id} hls={story.hls} url={story.url} poster={story.poster} status={story.status} paused={holding}
              onProgress={setProgress} onEnded={next} />
          )}
        </div>

        {/* Tap zones */}
        <button type="button" aria-label="Previous" onClick={prev} className="absolute inset-y-16 left-0 z-10 w-1/3" />
        <button type="button" aria-label="Next" onClick={next} className="absolute inset-y-16 right-0 z-10 w-1/3" />
        <button type="button" aria-label="Previous" onClick={prev} className="absolute left-2 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-white/20 p-1 text-white sm:block">
          <ChevronLeft size={20} />
        </button>
        <button type="button" aria-label="Next" onClick={next} className="absolute right-2 top-1/2 z-20 hidden -translate-y-1/2 rounded-full bg-white/20 p-1 text-white sm:block">
          <ChevronRight size={20} />
        </button>

        {/* Footer */}
        <div className="absolute inset-x-0 bottom-0 z-20 space-y-3 bg-gradient-to-t from-black/80 to-transparent p-4 pt-10">
          {story.caption && <p className="text-sm text-white">{story.caption}</p>}
          {story.product && (
            <Link href={`/products/${story.product.id}`} onClick={onClose}
              className="flex items-center gap-3 rounded-xl bg-white/95 p-2 pr-3 text-ink">
              {story.product.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={story.product.image} alt="" className="h-10 w-10 rounded-lg object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100"><ShoppingBag size={16} /></span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{story.product.title}</span>
                <span className="block text-xs text-slate-600">{money(Number(story.product.price))}</span>
              </span>
              <span className="rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white">Shop</span>
            </Link>
          )}
          {group.is_mine && (
            <div className="flex items-center justify-between">
              <button type="button" onClick={openViewers} className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Eye size={16} /> {story.views_count ?? 0} views
                {story.status === 'processing' && <span className="ml-2 text-xs font-normal text-white/70">Processing video…</span>}
                {story.status === 'failed' && <span className="ml-2 text-xs font-normal text-red-300">Video could not be processed</span>}
              </button>
              <button type="button" onClick={remove} disabled={busy} aria-label="Delete story" className="rounded-full p-2 text-white">
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
              </button>
            </div>
          )}
        </div>

        {/* Viewers sheet (owner) */}
        {showViewers && (
          <div className="absolute inset-x-0 bottom-0 z-30 max-h-[60%] overflow-y-auto rounded-t-2xl bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">Viewed by {viewers?.count ?? '…'}</h3>
              <button type="button" onClick={() => setShowViewers(false)} aria-label="Close viewers"><X size={18} /></button>
            </div>
            {!viewers ? (
              <Loader2 size={18} className="animate-spin text-slate-500" />
            ) : viewers.results.length === 0 ? (
              <p className="text-sm text-slate-600">No views yet.</p>
            ) : (
              <ul className="space-y-2">
                {viewers.results.map((v) => (
                  <li key={v.user_id} className="flex items-center gap-2">
                    {v.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold">{v.name[0]}</span>
                    )}
                    <span className="flex-1 truncate text-sm text-ink">{v.name}</span>
                    <span className="text-xs text-slate-500">{ago(v.viewed_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {reporting && <ReportModal targetType="story" targetId={story.id} onClose={() => setReporting(false)} />}
      </div>
    </div>
  );
}

/** Story video: plays muted-first on autoplay rules, reports progress, advances when it ends. */
function StoryVideo({
  hls, url, poster, status, paused, onProgress, onEnded,
}: {
  hls: string; url: string; poster: string; status: string; paused: boolean;
  onProgress: (p: number) => void; onEnded: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const v = wrap.current?.querySelector('video');
    if (!v) return;
    v.controls = false;
    v.autoplay = true;
    v.playsInline = true;
    const onTime = () => v.duration && onProgress(v.currentTime / v.duration);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('ended', onEnded);
    const start = () => v.play().catch(() => { v.muted = true; v.play().catch(() => undefined); });
    v.addEventListener('loadedmetadata', start);
    start();
    return () => {
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', onEnded);
      v.removeEventListener('loadedmetadata', start);
    };
  }, [onProgress, onEnded]);

  useEffect(() => {
    const v = wrap.current?.querySelector('video');
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => undefined);
  }, [paused]);

  return (
    <div ref={wrap} className="h-full w-full">
      <HlsVideo bare hls={hls} url={url} poster={poster} status={status} className="h-full w-full object-contain" />
    </div>
  );
}
