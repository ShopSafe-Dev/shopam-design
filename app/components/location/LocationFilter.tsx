'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, X } from 'lucide-react';
import { ANYWHERE, locationLabel, type LocationFilter as Filter } from '@/lib/api/locations';
import LocationPanel from './LocationPanel';

/**
 * "Location" pill + popover around LocationPanel. Explore and Shops now put LocationPanel inside their Filters
 * panel instead; this stays for any other screen that wants a standalone pill.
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
  const box = useRef<HTMLDivElement>(null);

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
            <LocationPanel
              value={value}
              onChange={(f) => {
                onChange(f);
                setOpen(false);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
