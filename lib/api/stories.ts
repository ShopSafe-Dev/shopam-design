import apiClient from './config';
import { STORY_MAX_SECONDS, uploadVideo } from '@/lib/feed/video';

export interface StoryProduct {
  id: string;
  title: string;
  price: string;
  image: string;
}

export interface Story {
  id: string;
  kind: 'image' | 'video';
  status: 'ready' | 'processing' | 'failed';
  /** Photo, or the original video while the stream is not ready. */
  url: string;
  /** Adaptive video stream (empty until ready). */
  hls: string;
  poster: string;
  duration_ms: number | null;
  caption: string;
  product: StoryProduct | null;
  created_at: string;
  expires_at: string;
  seen: boolean;
  /** Only on your own stories. */
  views_count?: number;
  live?: boolean;
}

export interface StoryVendor {
  user_id: string;
  vendor_id: string | null;
  name: string;
  logo: string;
}

export interface StoryGroup {
  vendor: StoryVendor;
  is_mine: boolean;
  following?: boolean;
  has_unseen: boolean;
  stories: Story[];
}

export interface StoryViewer {
  user_id: string;
  name: string;
  avatar: string;
  viewed_at: string;
}

export { STORY_MAX_SECONDS };

export const storiesApi = {
  async bar(): Promise<StoryGroup[]> {
    const { data } = await apiClient.get('/api/posts/stories');
    return ((data as { results?: StoryGroup[] })?.results ?? []) as StoryGroup[];
  },

  async ofVendor(vendorProfileId: string): Promise<StoryGroup> {
    const { data } = await apiClient.get(`/api/posts/stories/vendor/${vendorProfileId}`);
    const d = data as Omit<StoryGroup, 'is_mine'> & { is_mine?: boolean };
    return { ...d, is_mine: !!d.is_mine };
  },

  async mine(): Promise<Story[]> {
    const { data } = await apiClient.get('/api/posts/stories/mine');
    return ((data as { results?: Story[] })?.results ?? []) as Story[];
  },

  /** Photo story, or video story (uploaded straight to S3 first). */
  async create(input: {
    photo?: File | null;
    video?: File | null;
    poster?: Blob | null;
    caption?: string;
    productId?: string | null;
    onProgress?: (pct: number) => void;
  }): Promise<Story> {
    const form = new FormData();
    if (input.photo) form.append('media', input.photo);
    if (input.video) {
      const key = await uploadVideo(input.video, input.onProgress, '/api/posts/stories/video-upload');
      form.append('video_key', key);
      if (input.poster) form.append('poster', input.poster, 'poster.jpg');
    }
    if (input.caption) form.append('caption', input.caption);
    if (input.productId) form.append('product_id', input.productId);
    const { data } = await apiClient.post('/api/posts/stories', form, { headers: { 'Content-Type': 'multipart/form-data' } });
    return data as Story;
  },

  async markSeen(id: string): Promise<void> {
    await apiClient.post(`/api/posts/stories/${id}/view`);
  },

  async viewers(id: string): Promise<{ count: number; results: StoryViewer[] }> {
    const { data } = await apiClient.get(`/api/posts/stories/${id}/viewers`);
    return data as { count: number; results: StoryViewer[] };
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/api/posts/stories/${id}`);
  },
};
