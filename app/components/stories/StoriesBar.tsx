'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { authService } from '@/lib/api';
import { storiesApi, type Story, type StoryGroup } from '@/lib/api/stories';
import { subscribePush } from '@/lib/live/bus';
import StoryComposer from './StoryComposer';
import StoryViewer from './StoryViewer';

/** Ring around a shop logo: brand gradient while there is something unseen, grey once all seen. */
export function StoryRing({ unseen, children }: { unseen: boolean; children: React.ReactNode }) {
  return (
    <span className={`block rounded-full p-[2.5px] ${unseen ? 'bg-gradient-to-tr from-[#FA3728] via-[#ff7a45] to-[#ffc24b]' : 'bg-slate-300'}`}>
      <span className="block rounded-full bg-white p-[2px]">{children}</span>
    </span>
  );
}

function Logo({ src, name, size = 56 }: { src: string; name: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" style={{ width: size, height: size }} className="rounded-full object-cover" />
  ) : (
    <span style={{ width: size, height: size }} className="flex items-center justify-center rounded-full bg-gradient-to-br from-[#FA3728] to-[#E31B23] text-lg font-black text-white">
      {name[0] ?? '?'}
    </span>
  );
}

/** Story bar for the top of the feed. Shops with live stories; my own first (vendors also get "Add story"). */
export default function StoriesBar({ signedIn }: { signedIn: boolean }) {
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [composing, setComposing] = useState(false);
  const isVendor = signedIn && !!authService.getCurrentUser()?.is_vendor;

  const load = useCallback(() => {
    storiesApi.bar().then(setGroups).catch(() => undefined);
  }, []);

  useEffect(() => { load(); }, [load, signedIn]);

  // A new story anywhere: refresh the bar (cheap; one small request), unless a story is open.
  useEffect(() => subscribePush((ev) => {
    if (ev.topic === 'stories:new' && open === null) load();
  }), [load, open]);

  const markSeen = useCallback((id: string) => {
    setGroups((cur) => cur.map((g) => {
      const stories = g.stories.map((s) => (s.id === id ? { ...s, seen: true } : s));
      return { ...g, stories, has_unseen: stories.some((s) => !s.seen) };
    }));
  }, []);

  const removed = useCallback((id: string) => {
    setGroups((cur) => cur
      .map((g) => ({ ...g, stories: g.stories.filter((s) => s.id !== id) }))
      .filter((g) => g.stories.length > 0));
  }, []);

  const created = (s: Story) => {
    setGroups((cur) => {
      const mine = cur.find((g) => g.is_mine);
      if (mine) return cur.map((g) => (g.is_mine ? { ...g, stories: [...g.stories, s] } : g));
      load();
      return cur;
    });
  };

  const mineIndex = groups.findIndex((g) => g.is_mine);
  if (groups.length === 0 && !isVendor) return null;

  return (
    <>
      <div className="-mx-4 mb-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {isVendor && (
          <div className="flex w-16 shrink-0 flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => (mineIndex >= 0 ? setOpen(mineIndex) : setComposing(true))}
              className="relative"
              aria-label={mineIndex >= 0 ? 'View your story' : 'Add to your story'}
            >
              {mineIndex >= 0 ? (
                <StoryRing unseen={false}>
                  <Logo src={groups[mineIndex].vendor.logo} name={groups[mineIndex].vendor.name} />
                </StoryRing>
              ) : (
                <span className="flex h-[65px] w-[65px] items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-white text-slate-500">
                  <Plus size={22} />
                </span>
              )}
            </button>
            {mineIndex >= 0 && (
              <button type="button" onClick={() => setComposing(true)} aria-label="Add to your story"
                className="-mt-6 ml-10 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white ring-2 ring-white">
                <Plus size={12} />
              </button>
            )}
            <span className="w-full truncate text-center text-[11px] font-medium text-ink">Your story</span>
          </div>
        )}
        {groups.map((g, idx) => (g.is_mine ? null : (
          <button key={g.vendor.user_id} type="button" onClick={() => setOpen(idx)} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <StoryRing unseen={g.has_unseen}>
              <Logo src={g.vendor.logo} name={g.vendor.name} />
            </StoryRing>
            <span className={`w-full truncate text-center text-[11px] ${g.has_unseen ? 'font-semibold text-ink' : 'text-slate-500'}`}>{g.vendor.name}</span>
          </button>
        )))}
      </div>

      {open !== null && (
        <StoryViewer groups={groups} startGroup={open} signedIn={signedIn} onClose={() => setOpen(null)} onSeen={markSeen} onDeleted={removed} />
      )}
      {composing && <StoryComposer onClose={() => setComposing(false)} onCreated={created} />}
    </>
  );
}
