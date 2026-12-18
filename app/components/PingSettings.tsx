'use client';

import { useEffect, useState } from 'react';
import Switch from '@/app/components/ui/Switch';
import { pingEnabled, playPing, setPingEnabled, type PingKind } from '@/lib/notifications/ping';

type Key = 'sound' | PingKind;

/** Notification sound switches for this device (vendor dashboard settings). */
export default function PingSettings({ ordersLabel = 'Ping for new orders and order updates' }: { ordersLabel?: string }) {
  const [prefs, setPrefs] = useState({ sound: true, orders: true, messages: true });
  useEffect(() => {
    setPrefs({ sound: pingEnabled(), orders: pingEnabled('orders'), messages: pingEnabled('messages') });
  }, []);

  const toggle = (key: Key) => {
    const on = !prefs[key];
    setPingEnabled(on, key === 'sound' ? undefined : key);
    setPrefs((p) => ({ ...p, [key]: on }));
    if (on) playPing(key === 'sound' ? undefined : key); // sample of the sound
  };

  const rows: { key: Key; title: string; note: string }[] = [
    { key: 'sound', title: 'Notification sound', note: 'Play a short ping when something new arrives on this device' },
    ...(prefs.sound
      ? [
          { key: 'orders' as Key, title: 'Order updates', note: ordersLabel },
          { key: 'messages' as Key, title: 'Chat messages', note: 'Ping for new messages' },
        ]
      : []),
  ];

  return (
    <div className="divide-y divide-slate-100">
      {rows.map((r) => (
        <div key={r.key} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">{r.title}</p>
            <p className="text-xs text-slate-500">{r.note}</p>
          </div>
          <Switch checked={prefs[r.key]} onChange={() => toggle(r.key)} label={r.title} />
        </div>
      ))}
    </div>
  );
}
