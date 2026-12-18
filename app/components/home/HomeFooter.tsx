'use client';

import Link from 'next/link';
import { MapPin, Mail, Phone, Instagram, Twitter, Facebook, Linkedin, Music2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import ShopSafeLogo from '../ui/ShopSafeLogo';
import { useUser } from '@/lib/auth/useUser';
import { SITE, SOCIAL_LINKS, type SocialKey } from '@/lib/site';

const SOCIAL_ICON: Record<SocialKey, LucideIcon> = {
  x: Twitter,
  instagram: Instagram,
  facebook: Facebook,
  linkedin: Linkedin,
  tiktok: Music2,
};

interface FooterLink {
  href: string;
  label: string;
}

const YEAR = new Date().getFullYear();

/** Link lists shared by the phone and desktop footers, so both always say the same thing. */
function useFooterLinks() {
  const { isVendor } = useUser();
  const selling: FooterLink[] = isVendor
    ? [
        { href: '/dashboard', label: 'Vendor Dashboard' },
        { href: '/vendors', label: 'Vendor Directory' },
      ]
    : [
        { href: '/auth/signup', label: 'Become a Vendor' },
        { href: '/vendors', label: 'Vendor Directory' },
      ];
  const shopping: FooterLink[] = [
    { href: '/explore', label: 'Explore Products' },
    { href: '/feed', label: 'Feed' },
    { href: '/support', label: 'Help Center & FAQs' },
  ];
  const legal: FooterLink[] = [
    { href: '/terms', label: 'Terms of Service' },
    { href: '/privacy', label: 'Privacy Policy' },
    { href: '/returns', label: 'Returns & Refunds' },
  ];
  return { selling, shopping, legal };
}

function LinkList({ links, className }: { links: FooterLink[]; className: string }) {
  return (
    <ul className={className}>
      {links.map((l) => (
        <li key={l.href + l.label}>
          <Link href={l.href} className="font-medium transition-colors hover:text-ink">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function HomeFooter() {
  const { selling, shopping, legal } = useFooterLinks();

  return (
    <footer className="border-t border-slate-200/90 bg-white pt-8 pb-8 sm:pt-14 sm:pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* ================= MOBILE COMPACT FOOTER (< md) ================= */}
        <div className="block md:hidden space-y-6">
          <div className="space-y-2.5">
            <Link href="/" className="inline-block" aria-label="ShopSafeNG home">
              <ShopSafeLogo height={30} />
            </Link>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <MapPin size={13} className="text-[#FA3728]" /> {SITE.location}
              </span>
              <a href={`mailto:${SITE.email}`} className="flex items-center gap-1 hover:text-ink">
                <Mail size={13} className="text-[#FA3728]" /> {SITE.email}
              </a>
              {SITE.phone && (
                <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="flex items-center gap-1 hover:text-ink">
                  <Phone size={13} className="text-[#FA3728]" /> {SITE.phone}
                </a>
              )}
            </div>
          </div>

          {SOCIAL_LINKS.length > 0 && (
            <div className="flex items-center gap-2">
              {SOCIAL_LINKS.map((s) => {
                const Icon = SOCIAL_ICON[s.key];
                return (
                  <a
                    key={s.key}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 hover:text-ink"
                  >
                    <Icon size={14} />
                  </a>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-2 text-xs text-slate-600">
            <LinkList links={[...selling, ...shopping]} className="space-y-2" />
            <LinkList links={legal} className="space-y-2" />
          </div>

          <div className="border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            <span>
              © {YEAR} {SITE.company}. {SITE.brand} is operated by {SITE.company}.
            </span>
          </div>
        </div>

        {/* ================= DESKTOP DETAILED FOOTER (>= md) ================= */}
        <div className="hidden md:grid grid-cols-3 lg:grid-cols-6 gap-8 pb-12 border-b border-slate-100">
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-block" aria-label="ShopSafeNG home">
              <ShopSafeLogo height={38} />
            </Link>

            <p className="max-w-sm text-sm text-slate-500 leading-relaxed">
              Nigeria&apos;s <strong className="font-semibold text-slate-700">trusted marketplace</strong> for quality products and services from verified vendors. Shopping without stress.
            </p>

            <div className="space-y-2.5 pt-2 text-xs sm:text-sm text-slate-600">
              <div className="flex items-start gap-2.5">
                <MapPin size={16} className="mt-0.5 shrink-0 text-[#FA3728]" />
                <span>{SITE.location}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail size={16} className="shrink-0 text-[#FA3728]" />
                <a href={`mailto:${SITE.email}`} className="transition-colors hover:text-ink">
                  {SITE.email}
                </a>
              </div>
              {SITE.phone && (
                <div className="flex items-center gap-2.5">
                  <Phone size={16} className="shrink-0 text-[#FA3728]" />
                  <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="transition-colors hover:text-ink">
                    {SITE.phone}
                  </a>
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-3.5 text-sm font-bold tracking-tight text-ink">Start Selling</h3>
            <LinkList links={selling} className="space-y-2.5 text-xs text-slate-500 sm:text-sm" />
          </div>

          <div>
            <h3 className="mb-3.5 text-sm font-bold tracking-tight text-ink">Shopping</h3>
            <LinkList links={shopping} className="space-y-2.5 text-xs text-slate-500 sm:text-sm" />
          </div>

          {SOCIAL_LINKS.length > 0 ? (
            <div>
              <h3 className="mb-3.5 text-sm font-bold tracking-tight text-ink">Social</h3>
              <ul className="space-y-2.5 text-xs text-slate-500 sm:text-sm">
                {SOCIAL_LINKS.map((s) => {
                  const Icon = SOCIAL_ICON[s.key];
                  return (
                    <li key={s.key}>
                      <a
                        href={s.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 font-medium transition-colors hover:text-ink"
                      >
                        <Icon size={15} className="shrink-0 text-slate-400" />
                        <span>{s.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div aria-hidden="true" />
          )}

          <div>
            <h3 className="mb-3.5 text-sm font-bold tracking-tight text-ink">Legal</h3>
            <LinkList links={legal} className="space-y-2.5 text-xs text-slate-500 sm:text-sm" />
          </div>
        </div>

        <div className="hidden md:flex items-center justify-between gap-4 pt-8 text-xs text-slate-500">
          <p>
            {SITE.brand} is operated by <strong className="font-semibold text-slate-700">{SITE.company}</strong>. Built for smart buyers and verified merchants.
          </p>
          <p>© {YEAR} {SITE.company}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
