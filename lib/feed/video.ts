import apiClient from '@/lib/api/config';

/** Must match VIDEO_MAX_SECONDS on the server (social/video.py). Longer videos are refused here, and the server
 *  never encodes past this point either. */
export const VIDEO_MAX_SECONDS = 120;
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'];

/** Duration in seconds and a poster frame (JPEG), read in the browser. Rejects files the browser cannot open. */
export function inspectVideo(file: File): Promise<{ seconds: number; poster: Blob | null }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    v.src = url;
    const done = (r: { seconds: number; poster: Blob | null } | Error) => {
      URL.revokeObjectURL(url);
      if (r instanceof Error) reject(r);
      else resolve(r);
    };
    v.onerror = () => done(new Error('This video could not be opened. Try an MP4.'));
    v.onloadedmetadata = () => {
      const seconds = v.duration;
      // Poster: a frame about 1 s in (or the middle of very short clips).
      v.currentTime = Math.min(1, (seconds || 0) / 2);
    };
    v.onseeked = () => {
      const seconds = v.duration;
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
  });
}

/** Upload a video straight to S3 (presigned POST from the server). Returns the key to send with the post. */
export async function uploadVideo(file: File, onProgress?: (pct: number) => void): Promise<string> {
  const res = await apiClient.post('/api/posts/video-upload', { content_type: file.type, size: file.size });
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
