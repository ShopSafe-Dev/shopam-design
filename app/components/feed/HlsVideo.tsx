'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Play, Volume2, VolumeX } from 'lucide-react';

/**
 * Post video player (no browser controls).
 * - Poster (thumbnail) until it plays; a play icon in the middle.
 * - Tap anywhere on the video: play / pause. Small mute button bottom right. Thin progress line at the bottom.
 * - Loops. Pauses when scrolled out of view, and when another video starts (one at a time).
 * - Nothing is downloaded until the first tap (saves the viewer's data and CloudFront cost).
 * With `hls` it streams the adaptive version (Safari natively, other browsers via hls.js, loaded on first play).
 * Without `hls` (still processing, failed, or an old post) it plays the original file.
 *
 * `bare`: just the video element, no UI and no tap handling (the story viewer drives it itself).
 */

// Sound on/off is remembered across videos for this visit.
let mutedPref = false;
const PLAYING_EVENT = 'ss:video-playing';

export default function HlsVideo({
  hls,
  url,
  poster,
  status,
  className = '',
  bare = false,
}: {
  hls?: string;
  url?: string;
  poster?: string;
  status?: string;
  className?: string;
  bare?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useRef(Math.random().toString(36).slice(2));
  const player = useRef<{ destroy: () => void } | null>(null);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(bare);   // bare (stories) loads at once
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [muted, setMuted] = useState(mutedPref);
  const [progress, setProgress] = useState(0);

  // Play after a tap; if the browser refuses sound without a gesture, play muted.
  const tryPlay = useCallback(() => {
    const v = ref.current;
    if (!v || bare) return;
    v.muted = mutedPref;
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => undefined);
    });
  }, [bare]);

  // Attach the source once playback is wanted, then play.
  useEffect(() => {
    const video = ref.current;
    if (!video || !started) return;
    if (!hls || failed) {
      if (url && video.getAttribute('src') !== url) video.src = url;
      tryPlay();
      return;
    }
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = hls;
      tryPlay();
      return;
    }
    let cancelled = false;
    import('hls.js')
      .then(({ default: Hls }) => {
        if (cancelled || !ref.current) return;
        if (!Hls.isSupported()) {
          setFailed(true);
          return;
        }
        const h = new Hls({ capLevelToPlayerSize: true, startLevel: 0, maxBufferLength: 15 });
        h.on(Hls.Events.ERROR, (_e: unknown, data: { fatal?: boolean }) => {
          if (data?.fatal) setFailed(true);
        });
        h.on(Hls.Events.MANIFEST_PARSED, () => tryPlay());
        h.loadSource(hls);
        h.attachMedia(ref.current);
        player.current = h;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
    };
  }, [hls, url, failed, started, tryPlay]);

  // One video at a time; pause when another starts.
  useEffect(() => {
    if (bare) return;
    const onOther = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id.current) ref.current?.pause();
    };
    window.addEventListener(PLAYING_EVENT, onOther);
    return () => window.removeEventListener(PLAYING_EVENT, onOther);
  }, [bare]);

  // Pause when scrolled out of view.
  useEffect(() => {
    if (bare || !box.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) ref.current?.pause();
    }, { threshold: 0.25 });
    io.observe(box.current);
    return () => io.disconnect();
  }, [bare]);

  const toggle = useCallback(() => {
    const v = ref.current;
    if (!v) return;
    if (!started) {
      setStarted(true);
      return;
    }
    if (v.paused) v.play().catch(() => undefined);
    else v.pause();
  }, [started]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const v = ref.current;
    const next = !muted;
    mutedPref = next;
    setMuted(next);
    if (v) v.muted = next;
    if (!started) setStarted(true);
  };

  if (status === 'processing' && !hls && !url) {
    return (
      <div className={`relative flex items-center justify-center overflow-hidden bg-black ${className}`}>
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        )}
        <span className="relative flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
          <Loader2 size={14} className="animate-spin" /> Processing video…
        </span>
      </div>
    );
  }

  if (bare) {
    return <video ref={ref} poster={poster || undefined} playsInline preload="auto" className={`bg-black ${className}`} />;
  }

  return (
    <div
      ref={box}
      role="button"
      tabIndex={0}
      aria-label={playing ? 'Pause video' : 'Play video'}
      onClick={toggle}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          toggle();
        }
      }}
      className={`relative cursor-pointer select-none overflow-hidden bg-black ${className}`}
    >
      <video
        ref={ref}
        poster={poster || undefined}
        playsInline
        loop
        preload="none"
        muted={muted}
        onPlay={() => {
          setPlaying(true);
          window.dispatchEvent(new CustomEvent(PLAYING_EVENT, { detail: id.current }));
        }}
        onPause={() => setPlaying(false)}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration) setProgress(v.currentTime / v.duration);
        }}
        className="h-full w-full object-cover"
      />

      {/* Thumbnail until the first tap (some browsers ignore the poster with preload="none"). */}
      {!started && poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      )}

      {/* Centre: play icon when paused, spinner while buffering. */}
      {(!playing || waiting) && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm">
            {waiting && playing ? <Loader2 size={24} className="animate-spin" /> : <Play size={24} className="ml-0.5" fill="currentColor" />}
          </span>
        </span>
      )}

      {/* Mute, bottom right. */}
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
      >
        {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
      </button>

      {/* Thin progress line. */}
      {started && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/25">
          <span className="block h-full bg-white" style={{ width: `${progress * 100}%` }} />
        </span>
      )}
    </div>
  );
}
