import AppBar from '@/app/components/ui/AppBar';
import BottomNav from '@/app/components/BottomNav';
import Link from 'next/link';
import type { LegalDoc } from '@/lib/legal/types';

/** Renders a legal document (Terms, Privacy, Returns). Paragraphs starting with "- " render as bullet lists. */
export default function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <div className="min-h-screen bg-canvas pb-28 md:pb-16">
      <AppBar title={doc.title} />
      <article className="mx-auto max-w-2xl space-y-4 px-4 py-6 sm:px-6">
        <p className="text-xs text-slate-500">Effective date: {doc.effective} · {doc.company}</p>
        {doc.intro && <p className="text-sm leading-relaxed text-slate-700">{doc.intro}</p>}
        <nav aria-label="Contents" className="rounded-2xl border border-slate-200/80 bg-white p-4">
          <ol className="grid gap-1 text-xs text-slate-600 sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.title}>
                <a href={`#s${i + 1}`} className="hover:text-ink hover:underline">{i + 1}. {s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        {doc.sections.map((s, i) => (
          <section key={s.title} id={`s${i + 1}`} className="scroll-mt-20 rounded-2xl border border-slate-200/80 bg-white p-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-ink">{i + 1}. {s.title}</h2>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700">
              {groupBullets(s.body).map((block, j) =>
                Array.isArray(block) ? (
                  <ul key={j} className="list-disc space-y-1 pl-5">
                    {block.map((b, k) => <li key={k}>{b}</li>)}
                  </ul>
                ) : (
                  <p key={j}>{block}</p>
                )
              )}
            </div>
          </section>
        ))}
        <p className="px-1 text-xs text-slate-500">
          See also: <Link href="/terms" className="underline">Terms of Service</Link> ·{' '}
          <Link href="/privacy" className="underline">Privacy Policy</Link> ·{' '}
          <Link href="/returns" className="underline">Returns and Refunds</Link>
        </p>
      </article>
      <BottomNav />
    </div>
  );
}

function groupBullets(paragraphs: string[]): (string | string[])[] {
  const out: (string | string[])[] = [];
  for (const p of paragraphs) {
    if (p.startsWith('- ')) {
      const last = out[out.length - 1];
      if (Array.isArray(last)) last.push(p.slice(2));
      else out.push([p.slice(2)]);
    } else out.push(p);
  }
  return out;
}
