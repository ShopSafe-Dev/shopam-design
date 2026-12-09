'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, LocateFixed } from 'lucide-react';
import {
  ANYWHERE,
  RADIUS_OPTIONS,
  currentPosition,
  locationsService,
  type LocationFilter as Filter,
  type ShopLocations,
} from '@/lib/api/locations';

type Tab = 'any' | 'near' | 'city';

// Loaded once per page view and shared by every panel.
let placesCache: Promise<ShopLocations> | null = null;
function loadPlaces(): Promise<ShopLocations> {
  if (!placesCache) {
    placesCache = locationsService.shopLocations().catch(() => {
      placesCache = null;
      return { states: [], all_states: [] };
    });
  }
  return placesCache;
}

/**
 * The location choices on their own (Anywhere / Near me / Area), without a button or popover around them.
 * Used inside the Filters panels on Explore and Shops, and by the LocationFilter pill.
 */
export default function LocationPanel({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  const [tab, setTab] = useState<Tab>(value.mode);
  const [radius, setRadius] = useState(value.mode === 'near' ? value.radiusKm : 10);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [places, setPlaces] = useState<ShopLocations | null>(null);
  const [state, setState] = useState(value.mode === 'city' ? value.state : '');
  const [city, setCity] = useState(value.mode === 'city' ? value.city ?? '' : '');

  useEffect(() => {
    setTab(value.mode);
    if (value.mode === 'near') setRadius(value.radiusKm);
    if (value.mode === 'city') {
      setState(value.state);
      setCity(value.city ?? '');
    }
  }, [value]);

  useEffect(() => {
    let live = true;
    loadPlaces().then((p) => live && setPlaces(p));
    return () => {
      live = false;
    };
  }, []);

  const apply = (f: Filter) => onChange(f);

  const useMyLocation = async () => {
    setLocating(true);
    setGeoError('');
    try {
      const pos = await currentPosition();
      apply({ mode: 'near', lat: pos.lat, lng: pos.lng, radiusKm: radius });
    } catch (e) {
      setGeoError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const stateOptions = places?.states ?? [];
  const cities = stateOptions.find((s) => s.state === state)?.cities ?? [];

  return (
    <div>
      {/* Tabs */}
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-slate-100 p-1 text-xs font-bold">
        {(
          [
            ['any', 'Anywhere'],
            ['near', 'Near me'],
            ['city', 'Area'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full py-1.5 transition-colors ${tab === id ? 'bg-white text-ink shadow-sm' : 'text-slate-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'any' && (
        <div>
          <p className="text-sm text-slate-600">Show shops from all over Nigeria.</p>
          <button
            type="button"
            onClick={() => apply(ANYWHERE)}
            className="mt-4 w-full rounded-full bg-ink py-2.5 text-sm font-bold text-white hover:bg-black"
          >
            Show everywhere
          </button>
        </div>
      )}

      {tab === 'near' && (
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Distance</p>
          <div className="flex flex-wrap gap-1.5">
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadius(km)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  radius === km ? 'bg-ink text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Your position is used only to find nearby shops and is not saved. Shops without a map pin are placed
            in the middle of their area, so their distance shows as &ldquo;about&rdquo;.
          </p>
          {geoError && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{geoError}</p>}
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-ink py-2.5 text-sm font-bold text-white hover:bg-black disabled:opacity-60"
          >
            {locating ? <Loader2 size={15} className="animate-spin" /> : <LocateFixed size={15} />}
            {locating ? 'Finding you...' : value.mode === 'near' ? 'Update my location' : 'Use my location'}
          </button>
          {value.mode === 'near' && value.radiusKm !== radius && (
            <button
              type="button"
              onClick={() => apply({ ...value, radiusKm: radius })}
              className="mt-2 w-full rounded-full border border-slate-200 py-2 text-sm font-semibold text-ink hover:border-ink"
            >
              Keep my position, change to {radius} km
            </button>
          )}
        </div>
      )}

      {tab === 'city' && (
        <div className="space-y-3">
          {places === null ? (
            <div className="flex justify-center py-4">
              <Loader2 size={18} className="animate-spin text-slate-400" />
            </div>
          ) : stateOptions.length === 0 ? (
            <p className="text-sm text-slate-600">No shop has set its location yet.</p>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">State</span>
                <select
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value);
                    setCity('');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-ink"
                >
                  <option value="">Choose a state</option>
                  {stateOptions.map((s) => (
                    <option key={s.state} value={s.state}>
                      {s.state} ({s.shops})
                    </option>
                  ))}
                </select>
              </label>
              {state && (
                <div>
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">LGA</span>
                  <div className="max-h-48 space-y-0.5 overflow-y-auto pr-1">
                    {[{ city: '', shops: stateOptions.find((s) => s.state === state)?.shops ?? 0 }, ...cities].map((c) => {
                      const chosen = city === c.city;
                      return (
                        <button
                          key={c.city || '__all'}
                          type="button"
                          onClick={() => setCity(c.city)}
                          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                            chosen ? 'bg-slate-900/[0.05] font-semibold text-ink' : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span>
                            {c.city || `All of ${state}`} <span className="text-xs text-slate-400">({c.shops})</span>
                          </span>
                          {chosen && <Check size={13} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <button
                type="button"
                disabled={!state}
                onClick={() => apply({ mode: 'city', state, city: city || undefined })}
                className="w-full rounded-full bg-ink py-2.5 text-sm font-bold text-white hover:bg-black disabled:opacity-50"
              >
                Show shops here
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
