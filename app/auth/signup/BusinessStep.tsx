'use client';

import { useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Camera, Loader2 } from 'lucide-react';
import FloatingInput from '../../components/auth/FloatingInput';
import FloatingSelect from '../../components/auth/FloatingSelect';
import { BUSINESS_CATEGORIES, type BusinessData } from './data';

export default function BusinessStep({
  businessData,
  onChange,
  error,
  isSubmitting,
  onSubmit,
  onBack,
}: {
  businessData: BusinessData;
  onChange: (d: BusinessData) => void;
  error: string;
  isSubmitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const logoInputRef = useRef<HTMLInputElement>(null);

  return (
    <motion.div
      key="business"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
    >
      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {/* Logo */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Business logo <span className="font-normal normal-case text-slate-400">(optional)</span>
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 transition-colors hover:border-[#FA3728]"
            >
              {businessData.logoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={businessData.logoPreview} alt="Logo preview" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <Camera size={20} className="text-slate-400" />
              )}
            </button>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                onChange({ ...businessData, logo: file, logoPreview: URL.createObjectURL(file) });
              }}
            />
            <div className="text-sm text-slate-500">
              <p>PNG or JPG, up to 5 MB</p>
              {businessData.logoPreview && (
                <button
                  type="button"
                  onClick={() => onChange({ ...businessData, logo: null, logoPreview: '' })}
                  className="mt-1 text-xs font-medium text-red-500 hover:underline"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <FloatingInput
          id="shop_name"
          label="Shop name (what buyers see)"
          value={businessData.shop_name}
          onChange={(v) => onChange({ ...businessData, shop_name: v })}
        />

        <div>
          <FloatingInput
            id="business_name"
            label="Registered business name"
            value={businessData.business_name}
            onChange={(v) => onChange({ ...businessData, business_name: v })}
            autoComplete="organization"
          />
          <p className="mt-1 px-1 text-[11px] text-slate-500">
            Exactly as on your CAC certificate. It is checked against your CAC, Tax ID and payout bank account, and is not
            shown to buyers.
          </p>
        </div>

        <FloatingSelect
          id="business_category"
          label="Store category"
          value={businessData.business_category}
          onChange={(v) => onChange({ ...businessData, business_category: v as BusinessData['business_category'] })}
          options={BUSINESS_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
        />

        <FloatingInput
          id="business_address"
          label="Business address"
          value={businessData.business_address}
          onChange={(v) => onChange({ ...businessData, business_address: v })}
          autoComplete="street-address"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingInput
            id="cac_registration"
            label="CAC (optional)"
            value={businessData.cac_registration}
            onChange={(v) => onChange({ ...businessData, cac_registration: v })}
          />
          <FloatingInput
            id="tin"
            label="Tax ID (optional)"
            value={businessData.tin}
            onChange={(v) => onChange({ ...businessData, tin: v })}
          />
        </div>
      </div>

      {/* Marketing consent: optional and unticked by default (NDPA). */}
      <label className="mt-4 flex items-start gap-3 text-sm text-slate-500">
        <input
          type="checkbox"
          checked={businessData.marketing_opt_in}
          onChange={(e) => onChange({ ...businessData, marketing_opt_in: e.target.checked })}
          disabled={isSubmitting}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#FA3728] focus:ring-[#FA3728]"
        />
        <span>Send me seller tips, deals and updates by email. You can unsubscribe at any time.</span>
      </label>

      <div className="mt-5 sm:mt-6 space-y-2.5 sm:space-y-3">
        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="flex h-11 sm:h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FA3728] text-sm sm:text-base font-semibold text-white shadow-sm transition-all hover:bg-[#E31B23] hover:shadow-md active:scale-[0.99] disabled:opacity-80"
        >
          {isSubmitting ? (
            <><Loader2 size={18} className="animate-spin" /> Creating store…</>
          ) : (
            'Launch my store'
          )}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-slate-500 transition-colors hover:text-ink"
        >
          <ArrowLeft size={16} /> Back
        </button>
      </div>
    </motion.div>
  );
}
