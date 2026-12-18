import { LEGAL } from './legal/types';

/**
 * Public contact details shown in the footer and on the Help page. They come from the
 * legal details (lib/legal/types.ts) so every page says the same thing.
 *
 * Social links are set per environment (Amplify > Environment variables) and only the ones
 * that are set are shown:
 *   NEXT_PUBLIC_SOCIAL_X, NEXT_PUBLIC_SOCIAL_INSTAGRAM, NEXT_PUBLIC_SOCIAL_FACEBOOK,
 *   NEXT_PUBLIC_SOCIAL_LINKEDIN, NEXT_PUBLIC_SOCIAL_TIKTOK  (full https:// links)
 * NEXT_PUBLIC_SUPPORT_PHONE adds a phone number (leave unset for none).
 */
export const SITE = {
  company: LEGAL.company,
  brand: LEGAL.brand,
  url: LEGAL.site,
  email: LEGAL.email,
  location: LEGAL.location,
  phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || '',
};

export type SocialKey = 'x' | 'instagram' | 'facebook' | 'linkedin' | 'tiktok';

const SOCIAL_RAW: Record<SocialKey, string | undefined> = {
  x: process.env.NEXT_PUBLIC_SOCIAL_X,
  instagram: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM,
  facebook: process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK,
  linkedin: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN,
  tiktok: process.env.NEXT_PUBLIC_SOCIAL_TIKTOK,
};

export const SOCIAL_LABEL: Record<SocialKey, string> = {
  x: 'X (Twitter)',
  instagram: 'Instagram',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
};

/** Only links that are set and start with https:// */
export const SOCIAL_LINKS = (Object.keys(SOCIAL_RAW) as SocialKey[])
  .map((key) => ({ key, label: SOCIAL_LABEL[key], href: (SOCIAL_RAW[key] || '').trim() }))
  .filter((s) => s.href.startsWith('https://'));
