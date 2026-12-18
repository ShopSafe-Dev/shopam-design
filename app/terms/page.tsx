import type { Metadata } from 'next';
import LegalPage from '@/app/components/LegalPage';
import { TERMS } from '@/lib/legal/terms';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of Service for ShopSafeNG, operated by ShopSafeNG Online Solutions Limited.',
};

export default function Page() {
  return <LegalPage doc={TERMS} />;
}
