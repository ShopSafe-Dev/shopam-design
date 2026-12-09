import apiClient from './config';

/**
 * Location filtering (backend: accounts/geo.py).
 *
 * Shoppers pick either a state/city, or "near me" (their browser position + a radius in km).
 * The position is sent with each request and is not stored by the backend.
 */

/** mode 'city' = a state, optionally narrowed to one LGA (the backend stores the LGA as `city`). */
export type LocationFilter =
  | { mode: 'any' }
  | { mode: 'city'; state: string; city?: string }
  | { mode: 'near'; lat: number; lng: number; radiusKm: number };

export const ANYWHERE: LocationFilter = { mode: 'any' };
export const RADIUS_OPTIONS = [2, 5, 10, 25, 50, 100];

export interface ShopLocations {
  states: { state: string; shops: number; cities: { city: string; shops: number }[] }[];
  all_states: string[];
}

export interface VendorLocation {
  state: string;
  /** The LGA. `city` carries the same value for older code. */
  lga: string;
  city: string;
  /** A ward of the LGA, or ''. */
  area: string;
  has_pin: boolean;
  latitude: number | null;
  longitude: number | null;
  /** How "near me" places the shop: 'pin' (exact), 'area' / 'lga' (approximate), '' (no location yet). */
  search_point: '' | 'pin' | 'area' | 'lga';
  /** How far off the approximate point may be, in km (0 for a pin). */
  precision_km: number;
  updated_at: string | null;
  states: string[];
}

/** Query parameters for products, search and vendors. */
export function locationParams(f: LocationFilter): Record<string, string> {
  if (f.mode === 'city') {
    const p: Record<string, string> = { state: f.state };
    if (f.city) p.city = f.city;
    return p;
  }
  if (f.mode === 'near') {
    return { lat: f.lat.toFixed(5), lng: f.lng.toFixed(5), radius_km: String(f.radiusKm) };
  }
  return {};
}

export function locationLabel(f: LocationFilter): string {
  if (f.mode === 'city') return f.city ? `${f.city}, ${f.state}` : `All of ${f.state}`;
  if (f.mode === 'near') return `Within ${f.radiusKm} km`;
  return 'Anywhere';
}

export function sameLocation(a: LocationFilter, b: LocationFilter): boolean {
  return JSON.stringify(locationParams(a)) === JSON.stringify(locationParams(b)) && a.mode === b.mode;
}

/**
 * "350 m away", "2.4 km away", "18 km away".
 * approx (the shop has no pin, its area/LGA centre was used): "about 4 km away", never metres.
 */
export function formatDistance(km: number | null | undefined, approx?: boolean | null): string {
  if (km === null || km === undefined || !Number.isFinite(km)) return '';
  if (approx) return km < 1.5 ? 'nearby' : `about ${Math.round(km)} km away`;
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 50) * 50)} m away`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

export const locationsService = {
  /** States and cities that have open shops. */
  async shopLocations(): Promise<ShopLocations> {
    return (await apiClient.get<ShopLocations>('/api/commerce/locations')).data;
  },

  /** Vendor: their own shop location (includes the pin). */
  async getMine(): Promise<VendorLocation> {
    return (await apiClient.get<VendorLocation>('/api/accounts/profile/vendor-location')).data;
  },

  /** Vendor: set state, LGA, optional area, and optionally the pin (both coordinates) or clear it. */
  async saveMine(body: {
    state: string;
    lga: string;
    area?: string;
    latitude?: number;
    longitude?: number;
    clear_pin?: boolean;
  }): Promise<VendorLocation> {
    return (await apiClient.put<VendorLocation>('/api/accounts/profile/vendor-location', body)).data;
  },

  /** Reference list for the vendor form: LGAs of a state. */
  async lgas(state: string): Promise<string[]> {
    return (await apiClient.get<{ lgas: string[] }>('/api/accounts/places', { params: { state } })).data.lgas;
  },

  /** State, LGA and area (ward) nearest a point, worked out on the server from the place list. */
  async nearest(lat: number, lng: number): Promise<{ state: string; lga: string; area: string; distance_km: number }> {
    return (
      await apiClient.get<{ state: string; lga: string; area: string; distance_km: number }>('/api/accounts/places', {
        params: { lat: lat.toFixed(6), lng: lng.toFixed(6) },
      })
    ).data;
  },

  /** Reference list for the vendor form: areas (wards) of an LGA. */
  async areas(state: string, lga: string): Promise<string[]> {
    return (await apiClient.get<{ areas: string[] }>('/api/accounts/places', { params: { state, lga } })).data.areas;
  },
};

/** Ask the browser for the current position. Rejects with a message a person can act on. */
export function currentPosition(): Promise<{ lat: number; lng: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('This browser cannot share your location. Pick a city instead.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location access is blocked. Allow it for this site in your browser settings, or pick a city.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Finding your location took too long. Try again.'));
        } else {
          reject(new Error('Could not find your location. Try again or pick a city.'));
        }
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 }
    );
  });
}
