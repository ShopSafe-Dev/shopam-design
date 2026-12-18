'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { authService } from '@/lib/api';
import type { UserProfile } from '@/lib/api';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Your picture on the profile page: tap it to add or change it, with "Remove" under it once set.
 * Uploads to POST /api/accounts/profile/photo (checked on the server too).
 */
export default function ProfilePhoto({
  user,
  initials,
  onChange,
}: {
  user: UserProfile;
  initials: string;
  onChange: (u: UserProfile) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pic = (user as UserProfile & { profile_pic?: string | null }).profile_pic;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (!TYPES.includes(file.type)) return setError('Use a JPEG, PNG or WebP picture.');
    if (file.size > MAX_BYTES) return setError('The picture must be 5MB or smaller.');
    setBusy(true);
    try {
      const u = await authService.uploadProfilePhoto(file);
      if (u) onChange(u);
    } catch {
      setError('Upload failed. Please try again.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      const u = await authService.removeProfilePhoto();
      if (u) onChange(u);
    } catch {
      setError('Could not remove it. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={pic ? 'Change your profile photo' : 'Add a profile photo'}
        className="group relative h-16 w-16 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FA3728] focus-visible:ring-offset-2"
      >
        {pic ? (
          <img src={pic} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FA3728] text-xl font-bold text-white">{initials}</span>
        )}
        <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-ink text-white">
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Camera size={12} />}
        </span>
      </button>
      {pic && !busy && (
        <button type="button" onClick={remove} className="text-[11px] font-semibold text-slate-500 hover:text-red-600">
          Remove
        </button>
      )}
      {error && <p role="alert" className="max-w-[9rem] text-center text-[11px] text-red-600">{error}</p>}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void pick(e.target.files?.[0])}
      />
    </div>
  );
}
