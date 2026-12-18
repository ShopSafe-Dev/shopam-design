import apiClient, { API_ENDPOINTS } from './config';
import type { Notification } from './types';

export const notificationsService = {
  async list(): Promise<Notification[]> {
    const response = await apiClient.get<Notification[] | { results: Notification[] }>(
      API_ENDPOINTS.NOTIFICATIONS.LIST
    );
    const data = response.data as unknown;
    return Array.isArray(data) ? (data as Notification[]) : ((data as { results?: Notification[] }).results ?? []);
  },

  async markRead(id: number): Promise<void> {
    await apiClient.post(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id));
  },

  async markAllRead(): Promise<void> {
    await apiClient.post(API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ);
  },
};
