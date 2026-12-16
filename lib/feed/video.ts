import apiClient from '@/lib/api/config';

/** Must match VIDEO_MAX_SECONDS on the server (social/video.py). Longer videos are refused here, and the server
 *  never encodes past this point either. */
export const VIDEO_MAX_SECONDS = 120;
/** Must match STORY_MAX_SECONDS on the server. */
export const STORY_MAX_SECONDS = 60;
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'];

/** Duration in seconds and a poster frame (JPEG), read in the browser. Rejects files the browser cannot open. */
export function inspectVideo(file: File): Promise<{ seconds: number; poster: Blob | null }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'auto';          // iPhones only decode a frame with real data loaded, not just metadata
    v.muted = true;
    v.playsInline = true;
    let settled = false;
    let seconds = 0;
    const done = (r: { seconds: number; poster: Blob | null } | Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      v.removeAttribute('src');
      v.load();
      if (r instanceof Error) reject(r);
      else resolve(r);
    };
    // Some browsers never fire "seeked" for some files: post without a thumbnail rather than hang.
    const timer = setTimeout(() => done(seconds ? { seconds, poster: null } : new Error('This video could not be opened. Try an MP4.')), 8000);
    const grab = () => {
      try {
        const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight, 1));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(v.videoWidth * scale));
        c.height = Math.max(1, Math.round(v.videoHeight * scale));
        c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => done({ seconds, poster: b }), 'image/jpeg', 0.8);
      } catch {
        done({ seconds, poster: null });
      }
    };
    v.onerror = () => done(new Error('This video could not be opened. Try an MP4.'));
    v.onloadedmetadata = () => {
      seconds = v.duration;
    };
    v.onloadeddata = () => {
      // A frame about 1 s in (or the middle of very short clips) makes a better thumbnail than frame 0.
      const at = Math.min(1, (v.duration || 0) / 2);
      if (at > 0.05) {
        v.onseeked = grab;
        v.currentTime = at;
      } else {
        grab();
      }
    };
    v.src = url;
  });
}

/** Upload a video straight to S3 (presigned POST from the server). Returns the key to send with the post. */
export async function uploadVideo(
  file: File,
  onProgress?: (pct: number) => void,
  endpoint = '/api/posts/video-upload', // stories use /api/posts/stories/video-upload
): Promise<string> {
  const res = await apiClient.post(endpoint, { content_type: file.type, size: file.size });
  const data = res.data as { url: string; fields: Record<string, string>; key: string };
  const form = new FormData();
  Object.entries(data.fields).forEach(([k, v]) => form.append(k, String(v)));
  form.append('file', file); // must be last for S3
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', data.url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('Upload failed.')));
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.send(form);
  });
  return data.key;
}
