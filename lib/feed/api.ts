import apiClient from '@/lib/api/config';

/** Wrappers for the feed actions. Paths match the backend (social app). */
export interface FeedComment {
  id: string;
  post: string;
  comment: string;
  created_at: string;
  user: { id: string; username?: string; first_name?: string; last_name?: string; profile_pic?: string | null; is_vendor?: boolean };
}

interface Page<T> {
  results: T[];
  next?: string | null;
}

export const feedApi = {
  /** Returns the like id (needed to unlike). */
  async like(postId: string): Promise<string> {
    return (await apiClient.post<{ id: string }>('/api/sociallikes', { post: postId })).data.id;
  },
  async unlike(likeId: string): Promise<void> {
    await apiClient.delete(`/api/sociallikes/${encodeURIComponent(likeId)}`);
  },
  async comments(postId: string, page = 1): Promise<Page<FeedComment>> {
    const { data } = await apiClient.get<Page<FeedComment> | FeedComment[]>('/api/socialcomments', { params: { post: postId, page } });
    return Array.isArray(data) ? { results: data } : { results: data?.results ?? [], next: data?.next ?? null };
  },
  async addComment(postId: string, comment: string): Promise<FeedComment> {
    return (await apiClient.post<FeedComment>('/api/socialcomments', { post: postId, comment })).data;
  },
  async deleteComment(id: string): Promise<void> {
    await apiClient.delete(`/api/socialcomments/${encodeURIComponent(id)}`);
  },
  /** followed_vendor is the VendorProfile id. Returns the follow id (needed to unfollow). */
  async follow(vendorProfileId: string): Promise<string> {
    return (await apiClient.post<{ id: string }>('/api/socialfollows', { followed_vendor: vendorProfileId })).data.id;
  },
  async unfollow(followId: string): Promise<void> {
    await apiClient.delete(`/api/socialfollows/${encodeURIComponent(followId)}`);
  },
  async share(postId: string): Promise<number> {
    return (await apiClient.post<{ shares_count: number }>(`/api/posts/socialposts/${encodeURIComponent(postId)}/share`, {})).data.shares_count;
  },
};

export const isAuthError = (e: unknown): boolean => (e as { response?: { status?: number } })?.response?.status === 401;
export const errorText = (e: unknown, fallback: string): string => {
  const d = (e as { response?: { data?: Record<string, unknown> } })?.response?.data;
  const first = d && typeof d === 'object' ? Object.values(d)[0] : undefined;
  const msg = Array.isArray(first) ? first[0] : first;
  return typeof msg === 'string' ? msg : fallback;
};

/* ───────────── Personalised feed and hashtags (backend: social/feed.py) ───────────── */

/** latest = public, newest first. foryou = ranked for you (signed out: most popular). following = signed in only. */
export type FeedTab = 'foryou' | 'following' | 'latest';

export interface FeedPage {
  count: number;
  next: string | null;
  results: unknown[];
  /** Following tab while signed out. */
  signed_out?: boolean;
}

export interface FeedInterests {
  categories: string[];
  options: { id: string; label: string }[];
  show_picker: boolean;
  hashtags: string[];
}

export interface HashtagPage extends FeedPage {
  hashtag: string;
  posts: number;
  followers: number;
  is_following: boolean;
}

export const MAX_HASHTAGS = 5;

/** Same rule as the backend: #word, letters/numbers/_ , 2 to 30 long, case does not matter. */
export function hashtagsIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/#([A-Za-z0-9_]{2,30})(?![A-Za-z0-9_])/g)) {
    const name = m[1].toLowerCase();
    if (!out.includes(name)) out.push(name);
  }
  return out;
}

export const personalFeedApi = {
  async feed(tab: FeedTab, page = 1, pageSize = 10): Promise<FeedPage> {
    return (await apiClient.get<FeedPage>('/api/posts/feed', { params: { tab, page, page_size: pageSize } })).data;
  },
  async interests(): Promise<FeedInterests> {
    return (await apiClient.get<FeedInterests>('/api/posts/interests')).data;
  },
  async saveInterests(categories: string[]): Promise<FeedInterests> {
    return (await apiClient.put<FeedInterests>('/api/posts/interests', { categories })).data;
  },
  async skipInterests(): Promise<void> {
    await apiClient.post('/api/posts/interests/skip', {});
  },
  async notInterested(postId: string): Promise<void> {
    await apiClient.post(`/api/posts/socialposts/${encodeURIComponent(postId)}/not-interested`, {});
  },
  /** "Seen" for the do-not-repeat rule (signed in only; failures are ignored). */
  seen(postId: string): void {
    apiClient.post(`/api/posts/socialposts/${encodeURIComponent(postId)}/seen`, {}).catch(() => {});
  },
  async hideShop(vendorProfileId: string): Promise<void> {
    await apiClient.post('/api/posts/hidden-shops', { vendor_profile_id: vendorProfileId });
  },
  async unhideShop(vendorProfileId: string): Promise<void> {
    await apiClient.delete(`/api/posts/hidden-shops/${encodeURIComponent(vendorProfileId)}`);
  },
  async trendingHashtags(): Promise<{ name: string; posts: number }[]> {
    return (await apiClient.get<{ results: { name: string; posts: number }[] }>('/api/posts/hashtags/trending')).data.results;
  },
  async hashtag(name: string, page = 1): Promise<HashtagPage> {
    return (await apiClient.get<HashtagPage>(`/api/posts/hashtags/${encodeURIComponent(name)}`, { params: { page } })).data;
  },
  async followHashtag(name: string): Promise<void> {
    await apiClient.post(`/api/posts/hashtags/${encodeURIComponent(name)}/follow`, {});
  },
  async unfollowHashtag(name: string): Promise<void> {
    await apiClient.delete(`/api/posts/hashtags/${encodeURIComponent(name)}/follow`);
  },
};
