'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, Plus } from 'lucide-react';
import { storiesApi, type Story, type StoryGroup } from '@/lib/api/stories';
import StoryComposer from '@/app/components/stories/StoryComposer';
import StoryViewer from '@/app/components/stories/StoryViewer';

/** Dashboard card: my live stories (24 h) with views, "Add story", tap to watch / see viewers / delete. */
export default function MyStories({ name, logo }: { name: string; logo?: string | null }) {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [composing, setComposing] = useState(false);
  const [watching, setWatching] = useState(false);

  const load = useCallback(() => {
    storiesApi.mine().then((r) => setStories(r.filter((s) => s.live !== false).reverse())).catch(() => setStories([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const live = stories ?? [];
  const views = live.reduce((n, s) => n + (s.views_count ?? 0), 0);
  const group: StoryGroup = {
    vendor: { user_id: 'me', vendor_id: null, name: name || 'Your shop', logo: logo ?? '' },
    is_mine: true,
    has_unseen: false,
    stories: live,
  };

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4">
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-bold text-ink">Your story</h3>
        <p className="text-xs text-slate-600">
          {stories === null ? 'Loading…' : live.length === 0
            ? 'Share a photo or a short video. It shows for 24 hours.'
            : `${live.length} live · `}
          {live.length > 0 && <span className="inline-flex items-center gap-1"><Eye size={12} /> {views} views</span>}
        </p>
      </div>
      {live.length > 0 && (
        <button type="button" onClick={() => setWatching(true)} className="rounded-full border border-slate-200 px-3.5 py-2 text-[13px] font-semibold text-ink hover:border-ink">
          View
        </button>
      )}
      <button type="button" onClick={() => setComposing(true)} className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[13px] font-semibold text-white">
        <Plus size={15} /> Add story
      </button>
      {composing && <StoryComposer onClose={() => setComposing(false)} onCreated={() => load()} />}
      {watching && live.length > 0 && (
        <StoryViewer groups={[group]} startGroup={0} signedIn onClose={() => { setWatching(false); load(); }}
          onDeleted={(id) => setStories((cur) => (cur ?? []).filter((s) => s.id !== id))} />
      )}
    </div>
  );
}
