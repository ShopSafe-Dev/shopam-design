'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { staffPromosApi, type PlatformPromo } from '@/lib/api/promos';
import { Card, Empty, ErrorBox, PageHeader, Spinner, btn, errMsg } from '../ui';
import { STATE_TONE, fmtWhen } from '@/lib/promos/form';

export default function StaffPromosPage() {
  const [rows, setRows] = useState<PlatformPromo[]>([]);
  const [feeRate, setFeeRate] = useState('0.10');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await staffPromosApi.list();
      setRows(r.results);
      setFeeRate(r.fee_rate);
      setError('');
    } catch (err) {
      setError(errMsg(err, 'Could not load promotions.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader
        title="Promotions"
        subtitle={`Promo codes and automatic discounts. ShopSafeNG pays for them: vendor payouts never change. Each order's discount is capped at ShopSafeNG's ${Math.round(Number(feeRate) * 100)}% fee on it.`}
        action={
          <Link href="/staff-panel/promos/new" className={btn.primary}>
            <Plus size={16} /> New promotion
          </Link>
        }
      />
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : (
        <Card className="overflow-x-auto">
          {rows.length === 0 ? (
            <Empty text="No promotions yet." />
          ) : (
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                  <th className="px-4 py-2.5 font-semibold">Promotion</th>
                  <th className="px-4 py-2.5 font-semibold">Discount</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold">Runs</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Uses</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Cost</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <Link href={`/staff-panel/promos/${p.id}`} className="font-semibold text-ink hover:underline">{p.name}</Link>
                      <p className="text-xs text-slate-500">{p.kind === 'code' ? `Code ${p.code}` : 'Automatic'}{p.first_order_only ? ' · first purchase' : ''}</p>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{p.label}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATE_TONE[p.state]}`}>{p.state}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {fmtWhen(p.starts_at)}{p.ends_at ? ` to ${fmtWhen(p.ends_at)}` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right">{(p.uses ?? 0).toLocaleString()}{p.max_uses ? ` / ${p.max_uses}` : ''}</td>
                    <td className="px-4 py-2.5 text-right">₦{Number(p.cost ?? 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}
    </>
  );
}
