import type { Category } from '@/lib/api/types';

/** ISO -> value for <input type="datetime-local"> (browser time). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO (with time zone), or null when empty. */
export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Category tree -> flat list with "Parent > Child" names, for pickers. */
export function flattenCategories(tree: Category[], prefix = ''): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  for (const c of tree ?? []) {
    const name = prefix ? `${prefix} > ${c.name}` : c.name;
    out.push({ id: c.id, name });
    if (Array.isArray(c.subcategories)) out.push(...flattenCategories(c.subcategories as Category[], name));
  }
  return out;
}

export const STATE_TONE: Record<string, string> = {
  live: 'bg-emerald-50 text-emerald-700',
  scheduled: 'bg-blue-50 text-blue-700',
  paused: 'bg-amber-50 text-amber-700',
  ended: 'bg-slate-100 text-slate-500',
};

export function fmtWhen(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
