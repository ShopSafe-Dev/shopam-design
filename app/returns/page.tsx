import type { Metadata } from 'next';
import LegalPage from '@/app/components/LegalPage';
import { RETURNS } from '@/lib/legal/returns';

export const metadata: Metadata = {
  title: 'Returns and Refunds',
  description: 'Returns and Refunds for ShopSafeNG, operated by ShopAm Limited.',
};

export default function Page() {
  return <LegalPage doc={RETURNS} />;
}
