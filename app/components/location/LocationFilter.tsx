'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Loader2, LocateFixed, MapPin, X } from 'lucide-react';
import {
  ANYWHERE,
  RADIUS_OPTIONS,
  currentPosition,
  locationLabel,
  locationsService,
  type LocationFilter as Filter,
  type ShopLocations,
} from '@/lib/api/locations';

type Tab = 'any' | 'near' | 'city';

/**
 * "Location" pill + panel: Anywhere, Near me (browser position + radius) or a state/city.
 * Calls onChange only when the shopper applies a choice.
 */
export default function LocationFilter({
  value,
  onChange,
  align = 'left',
}: {
  value: Filter;
  onChange: (f: Filter) => void;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(value.mode);
  const [radius, setRadius] = useState(value.mode === 'near' ? value.radiusKm : 10);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [places, setPlaces] = useState<ShopLocations | null>(null);
  const [state, setState] = useState(value.mode === 'city' ? value.state : '');
  const [city, setCity] = useState(value.mode === 'city' ? value.city ?? '' : '');
  const box = useRef<HTMLDivElement>(null);

  // Sync the panel with the applied value each time it opens.
  useEffect(() => {
    if (!open) return;
    setTab(value.mode);
    setGeoError('');
    if (value.mode === 'near') setRadius(value.radiusKm);
    if (value.mode === 'city') {
      setState(value.state);
      setCity(value.city ?? '');
    }
  }, [open, value]);

  // States/cities that have shops, loaded the first time the panel opens.
  useEffect(() => {
    if (!open || places) return;
    locationsService
      .shopLocations()
      .then(setPlaces)
      .catch(() => setPlaces({ states: [], all_states: [] }));
  }, [open, places]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const apply = (f: Filter) => {
    onChange(f);
    setOpen(false);
  };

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
  const active = value.mode !== 'any';

  return (
    <div className="relative" ref={box}>
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`flex max-w-[220px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
            active || open ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
          }`}
        >
          <MapPin size={15} className="shrink-0" />
          <span className="truncate">{active ? locationLabel(value) : 'Location'}</span>
        </button>
        {active && (
          <button
            type="button"
            onClick={() => onChange(ANYWHERE)}
            aria-label="Clear location filter"
            className="-ml-1 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:text-[#FA3728]"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed inset-x-4 top-24 z-50 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] sm:absolute sm:inset-x-auto sm:top-full sm:mt-3 sm:w-80 ${
              align === 'right' ? 'sm:right-0' : 'sm:left-0'
            }`}
          >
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
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
