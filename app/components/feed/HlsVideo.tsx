'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Plays a post video. With `hls` it streams the adaptive HLS version (quality follows the viewer's network):
 * Safari plays it natively, other browsers use hls.js (loaded only when a video is on screen).
 * Without `hls` (still processing, failed, or an old post) it plays the original file.
 */
export default function HlsVideo({
  hls,
  url,
  poster,
  status,
  className = '',
}: {
  hls?: string;
  url?: string;
  poster?: string;
  status?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || !hls || failed) return;
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = hls;
      return;
    }
    let player: { destroy: () => void } | null = null;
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
        h.loadSource(hls);
        h.attachMedia(ref.current);
        player = h;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      player?.destroy();
    };
  }, [hls, failed]);

  if (status === 'processing' && !hls && !url) {
    return (
      <div className={`relative flex items-center justify-center bg-black ${className}`}>
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="absolute inset-0 h-full w-full object-contain opacity-60" />
        )}
        <span className="relative flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
          <Loader2 size={14} className="animate-spin" /> Processing video…
        </span>
      </div>
    );
  }

  const direct = !hls || failed ? url : undefined;
  return (
    <video
      ref={ref}
      src={direct}
      poster={poster || undefined}
      controls
      playsInline
      preload="none"
      className={`bg-black ${className}`}
    />
  );
}
