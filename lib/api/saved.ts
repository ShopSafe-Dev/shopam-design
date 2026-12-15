import apiClient from './config';
import type { ProductService } from './types';

export type SavedKind = 'post' | 'product';

export const savedApi = {
  async save(kind: SavedKind, id: string): Promise<void> {
    await apiClient.post('/api/posts/saved', { kind, id });
  },
  async unsave(kind: SavedKind, id: string): Promise<void> {
    await apiClient.delete(`/api/posts/saved/${kind}/${id}`);
  },
  async list<T = unknown>(kind: SavedKind, page = 1): Promise<{ results: T[]; has_more: boolean }> {
    return (await apiClient.get('/api/posts/saved', { params: { kind, page, page_size: 20 } })).data;
  },
};

export type SavedProduct = ProductService;
