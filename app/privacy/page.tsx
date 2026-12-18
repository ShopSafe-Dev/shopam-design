import type { Metadata } from 'next';
import LegalPage from '@/app/components/LegalPage';
import { PRIVACY } from '@/lib/legal/privacy';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for ShopSafeNG, operated by ShopSafeNG Online Solutions Limited.',
};

export default function Page() {
  return <LegalPage doc={PRIVACY} />;
}
