'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, LocateFixed, MapPin } from 'lucide-react';
import { currentPosition, locationsService, type VendorLocation } from '@/lib/api/locations';

function apiError(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const flat = Object.values(data as Record<string, unknown>)
      .flat()
      .filter((v) => typeof v === 'string');
    if (flat.length) return flat.join(' ');
  }
  return fallback;
}

const selectCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-ink disabled:bg-slate-50 disabled:text-slate-400';

/**
 * Shop location: state -> LGA -> area (ward, optional), all from the official list, plus an optional map pin.
 * Without a pin, "near me" uses the centre of the area (or LGA), so the distance shoppers see is approximate.
 * Shoppers never see the pin itself.
 */
export default function LocationSection() {
  const [loc, setLoc] = useState<VendorLocation | null>(null);
  const [loadError, setLoadError] = useState('');
  const [state, setState] = useState('');
  const [lga, setLga] = useState('');
  const [area, setArea] = useState('');
  const [lgas, setLgas] = useState<string[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [listBusy, setListBusy] = useState(false);
  const [pin, setPin] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [pinChanged, setPinChanged] = useState(false);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const fill = (v: VendorLocation) => {
    setLoc(v);
    setState(v.state);
    setLga(v.lga || v.city);
    setArea(v.area);
    setPin(v.has_pin && v.latitude !== null && v.longitude !== null ? { lat: v.latitude, lng: v.longitude } : null);
    setPinChanged(false);
  };

  useEffect(() => {
    locationsService
      .getMine()
      .then(fill)
      .catch((e) => setLoadError(apiError(e, 'Could not load your shop location.')));
  }, []);

  // LGAs of the chosen state.
  useEffect(() => {
    if (!state) {
      setLgas([]);
      return;
    }
    let live = true;
    setListBusy(true);
    locationsService
      .lgas(state)
      .then((l) => live && setLgas(l))
      .catch(() => live && setLgas([]))
      .finally(() => live && setListBusy(false));
    return () => {
      live = false;
    };
  }, [state]);

  // Areas of the chosen LGA.
  useEffect(() => {
    if (!state || !lga) {
      setAreas([]);
      return;
    }
    let live = true;
    locationsService
      .areas(state, lga)
      .then((a) => live && setAreas(a))
      .catch(() => live && setAreas([]));
    return () => {
      live = false;
    };
  }, [state, lga]);

  const touch = () => setSaved(false);

  const takePin = async () => {
    setLocating(true);
    setError('');
    touch();
    try {
      const p = await currentPosition();
      setPin(p);
      setPinChanged(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };

  const removePin = () => {
    setPin(null);
    setPinChanged(true);
    touch();
  };

  const save = async () => {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const body: Parameters<typeof locationsService.saveMine>[0] = { state, lga, area };
      if (pinChanged && pin) {
        body.latitude = pin.lat;
        body.longitude = pin.lng;
      } else if (pinChanged && !pin) {
        body.clear_pin = true;
      }
      fill(await locationsService.saveMine(body));
      setSaved(true);
    } catch (e) {
      setError(apiError(e, 'Could not save your location.'));
    } finally {
      setBusy(false);
    }
  };

  const dirty =
    !!loc && (state !== loc.state || lga !== (loc.lga || loc.city) || area !== loc.area || pinChanged);

  // What "near me" will use after saving (or now, when nothing changed).
  const accuracy =
    pin
      ? 'Exact: your map pin.'
      : area
        ? `Approximate: the middle of ${area}.`
        : lga
          ? `Approximate: the middle of ${lga} LGA${loc && !dirty && loc.precision_km ? `, which can be about ${loc.precision_km} km off` : ''}.`
          : 'Not listed in "near me" yet.';

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <MapPin size={16} className="text-ink" />
          <h3 className="text-sm font-bold text-ink">Shop location</h3>
        </div>
        <p className="mt-1 text-xs text-slate-600">
          Shoppers find shops by area, or near them. Your exact pin is never shown, only the distance.
        </p>
      </div>

      {loadError ? (
        <p className="px-4 py-4 text-sm text-red-600">{loadError}</p>
      ) : !loc ? (
        <div className="flex justify-center py-6">
          <Loader2 size={18} className="animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="space-y-4 px-4 py-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-600">State</span>
              <select
                value={state}
                onChange={(e) => {
                  setState(e.target.value);
                  setLga('');
                  setArea('');
                  touch();
                }}
                className={selectCls}
              >
                <option value="">Choose your state</option>
                {loc.states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-600">LGA</span>
              <select
                value={lga}
                disabled={!state || listBusy}
                onChange={(e) => {
                  setLga(e.target.value);
                  setArea('');
                  touch();
                }}
                className={selectCls}
              >
                <option value="">{listBusy ? 'Loading...' : 'Choose your LGA'}</option>
                {/* Keep a saved value visible even if the list has not loaded yet. */}
                {lga && !lgas.includes(lga) && <option value={lga}>{lga}</option>}
                {lgas.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-600">Area (optional)</span>
              <select
                value={area}
                disabled={!lga}
                onChange={(e) => {
                  setArea(e.target.value);
                  touch();
                }}
                className={selectCls}
              >
                <option value="">Whole LGA</option>
                {area && !areas.includes(area) && <option value={area}>{area}</option>}
                {areas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="-mt-2 text-[11px] text-slate-500">
            Areas are the official wards of your LGA. Picking one puts you much closer to the right spot when you have no
            pin.
          </p>

          <div className="rounded-xl bg-slate-50 px-3 py-3">
            <p className="text-sm font-semibold text-ink">Map pin</p>
            {pin ? (
              <p className="mt-0.5 text-xs text-slate-600">
                {pinChanged ? 'New pin taken from this device. Save to use it.' : 'Set.'}
                {pin.accuracy ? ` Accurate to about ${Math.round(pin.accuracy)} m.` : ''}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-600">
                Not set. Shops with a pin show their exact distance to nearby shoppers. Set it while you are at the shop.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={takePin}
                disabled={locating}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-60"
              >
                {locating ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />}
                {locating ? 'Finding you...' : pin ? 'Move pin to where I am now' : 'Use my current location'}
              </button>
              {pin && (
                <button
                  type="button"
                  onClick={removePin}
                  className="rounded-full px-3 py-2 text-xs font-semibold text-slate-600 hover:text-red-600"
                >
                  Remove pin
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-600">
            <span className="font-semibold text-ink">Near-me position: </span>
            {accuracy}
          </p>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={busy || !dirty || !state || !lga}
              className="rounded-full bg-[#FA3728] px-5 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save location'}
            </button>
            {saved && !dirty && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Check size={13} /> Saved
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
