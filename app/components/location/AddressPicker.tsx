'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, LocateFixed, MapPin } from 'lucide-react';
import { MAP_ID, MAP_REGIONS, loadGoogleMaps } from '@/lib/maps/google';

export interface PickedAddress {
  /** Full address text (Google's formatted address + the buyer's extra details). */
  address: string;
  lat: number | null;
  lng: number | null;
}

const LAGOS = { lat: 6.5244, lng: 3.3792 };

/**
 * Delivery address with Google Maps:
 *  - type and pick from Google's address suggestions (Places API New),
 *  - see it on a map and drag the pin to the exact gate / door, or tap the map, or use "My location",
 *  - add details Google can't know (flat number, landmark).
 * Calls onChange on every change. Requires NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (the checkout page falls back to
 * plain text fields without it).
 */
export default function AddressPicker({ onChange }: { onChange: (v: PickedAddress) => void }) {
  const mapEl = useRef<HTMLDivElement>(null);
  const g = useRef<any>(null);
  const map = useRef<any>(null);
  const marker = useRef<any>(null);
  const token = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [picked, setPicked] = useState('');
  const [details, setDetails] = useState('');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  // Report up.
  useEffect(() => {
    const base = picked || query.trim();
    onChange({
      address: [details.trim(), base].filter(Boolean).join(', '),
      lat: pin?.lat ?? null,
      lng: pin?.lng ?? null,
    });
  }, [picked, query, details, pin, onChange]);

  const placePin = useCallback((pos: { lat: number; lng: number }, pan = true) => {
    setPin(pos);
    if (!map.current || !g.current) return;
    if (pan) {
      map.current.panTo(pos);
      if (map.current.getZoom() < 16) map.current.setZoom(17);
    }
    if (marker.current) marker.current.position = pos;
  }, []);

  // Load Maps, create the map and the draggable pin.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const google = await loadGoogleMaps();
        const { Map } = await google.maps.importLibrary('maps');
        const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
        const places = await google.maps.importLibrary('places');
        if (cancelled || !mapEl.current) return;
        g.current = { google, places };
        token.current = new places.AutocompleteSessionToken();
        map.current = new Map(mapEl.current, {
          center: LAGOS,
          zoom: 11,
          mapId: MAP_ID,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
        });
        marker.current = new AdvancedMarkerElement({ map: map.current, gmpDraggable: true, title: 'Delivery point' });
        marker.current.addListener('dragend', () => {
          const p = marker.current.position;
          const lat = typeof p.lat === 'function' ? p.lat() : p.lat;
          const lng = typeof p.lng === 'function' ? p.lng() : p.lng;
          setPin({ lat, lng });
        });
        map.current.addListener('click', (e: any) => {
          if (e.latLng) placePin({ lat: e.latLng.lat(), lng: e.latLng.lng() }, false);
        });
        setReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [placePin]);

  // Suggestions as the buyer types (debounced; one billing session until a place is picked).
  useEffect(() => {
    if (!ready || picked || query.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion } = g.current.places;
        const { suggestions: list } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: query,
          sessionToken: token.current,
          includedRegionCodes: MAP_REGIONS,
          ...(map.current ? { locationBias: map.current.getCenter() } : {}),
        });
        setSuggestions((list || []).filter((s: any) => s.placePrediction).slice(0, 5));
      } catch {
        setSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, ready, picked]);

  const choose = async (s: any) => {
    setSuggestions([]);
    try {
      const place = s.placePrediction.toPlace();
      await place.fetchFields({ fields: ['formattedAddress', 'location'] });
      setPicked(place.formattedAddress || s.placePrediction.text?.toString() || query);
      setQuery(place.formattedAddress || query);
      if (place.location) placePin({ lat: place.location.lat(), lng: place.location.lng() });
    } catch {
      setPicked(s.placePrediction.text?.toString() || query);
    }
    token.current = new g.current.places.AutocompleteSessionToken();   // next search = new session
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        placePin({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <label htmlFor="addr-search" className="mb-1.5 block text-xs font-semibold text-slate-600">Delivery address</label>
        <input
          id="addr-search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPicked('');
          }}
          placeholder={failed ? 'House number, street, area, city' : 'Start typing your address'}
          autoComplete="off"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-ink outline-none focus:border-ink sm:text-sm"
        />
        {suggestions.length > 0 && (
          <ul role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            {suggestions.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => void choose(s)}
                  className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                >
                  <MapPin size={14} className="mt-0.5 shrink-0 text-slate-400" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{s.placePrediction.mainText?.toString() ?? s.placePrediction.text?.toString()}</span>
                    <span className="block truncate text-xs text-slate-500">{s.placePrediction.secondaryText?.toString() ?? ''}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!failed && (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200">
          <div ref={mapEl} className="h-56 w-full bg-slate-100 sm:h-64" />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-100">
              <Loader2 size={20} className="animate-spin text-slate-500" />
            </div>
          )}
          <button
            type="button"
            onClick={useMyLocation}
            className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-md"
          >
            {locating ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />} My location
          </button>
        </div>
      )}
      {!failed && (
        <p className="text-[11px] text-slate-500">
          {pin ? 'Drag the pin, or tap the map, to the exact gate or door.' : 'Pick your address above, or tap the map to drop a pin.'}
        </p>
      )}

      <div>
        <label htmlFor="addr-details" className="mb-1.5 block text-xs font-semibold text-slate-600">Flat / house number, landmark (optional)</label>
        <input
          id="addr-details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="e.g. Flat 3B, opposite the filling station"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-ink outline-none focus:border-ink sm:text-sm"
        />
      </div>
    </div>
  );
}
