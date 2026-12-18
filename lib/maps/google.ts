/**
 * Loads the Google Maps JavaScript API once, on demand (only pages that need a map pay for it).
 *
 * Env (Amplify > Environment variables):
 *   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY  browser key, restricted to your domains, with "Maps JavaScript API" and
 *                                    "Places API (New)" enabled. Without it the app falls back to plain text fields.
 *   NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID   a Map ID (Google Cloud > Map Management). Needed for the draggable pin.
 *   NEXT_PUBLIC_MAPS_REGIONS         address suggestions limited to these countries, comma separated (default "ng").
 */

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
export const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
export const MAP_REGIONS = (process.env.NEXT_PUBLIC_MAPS_REGIONS || 'ng')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const mapsEnabled = () => !!MAPS_KEY;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Google = any;
let loading: Promise<Google> | null = null;

export function loadGoogleMaps(): Promise<Google> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (w.google?.maps?.importLibrary) return Promise.resolve(w.google);
  if (loading) return loading;
  if (!MAPS_KEY) return Promise.reject(new Error('Maps key missing'));
  loading = new Promise((resolve, reject) => {
    const cb = '__shopsafeMapsReady';
    w[cb] = () => resolve(w.google);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&v=weekly&loading=async&callback=${cb}`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error('Could not load Google Maps'));
    };
    document.head.appendChild(s);
  });
  return loading;
}
