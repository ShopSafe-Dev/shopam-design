'use client';

import { useCallback, useEffect, useState } from 'react';
import { ANYWHERE, type LocationFilter } from '@/lib/api/locations';

/**
 * The shopper's location filter, shared by Explore and Shops and remembered on this device.
 * A "near me" position is kept for 6 hours only, then the shopper is asked again.
 */
const KEY = 'ssng:location-filter';
const NEAR_TTL_MS = 6 * 60 * 60 * 1000;

function load(): LocationFilter {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return ANYWHERE;
    const v = JSON.parse(raw) as LocationFilter & { savedAt?: number };
    if (v.mode === 'city' && typeof v.state === 'string' && v.state) {
      return { mode: 'city', state: v.state, city: v.city || undefined };
    }
    if (
      v.mode === 'near' &&
      Number.isFinite(v.lat) &&
      Number.isFinite(v.lng) &&
      Number.isFinite(v.radiusKm) &&
      typeof v.savedAt === 'number' &&
      Date.now() - v.savedAt < NEAR_TTL_MS
    ) {
      return { mode: 'near', lat: v.lat, lng: v.lng, radiusKm: v.radiusKm };
    }
  } catch {
    /* storage unavailable: start with Anywhere */
  }
  return ANYWHERE;
}

function save(f: LocationFilter) {
  try {
    if (f.mode === 'any') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, JSON.stringify({ ...f, savedAt: Date.now() }));
  } catch {
    /* ignore */
  }
}

export function useLocationFilter(): {
  location: LocationFilter;
  setLocation: (f: LocationFilter) => void;
  /** False until the saved filter has been read, so pages do not load twice. */
  ready: boolean;
} {
  const [location, setState] = useState<LocationFilter>(ANYWHERE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  const setLocation = useCallback((f: LocationFilter) => {
    setState(f);
    save(f);
  }, []);

  return { location, setLocation, ready };
}
