import { apiClient } from '@/lib/api/client';
import { API_V1 } from '@/lib/api/endpoints';
import type { Page } from '@/types/api';
import type { NotificationRead } from '@/types/domain';

/** In-app notifications (API.md, module `notifications`) — every role, own notifications only. */
export const notificationsApi = {
  list: (unreadOnly = false) =>
    apiClient.get<Page<NotificationRead>>(
      `${API_V1}/notifications/me?unread_only=${unreadOnly}&page=1&size=50`,
    ),
  unreadCount: () => apiClient.get<{ count: number }>(`${API_V1}/notifications/me/unread-count`),
  markRead: (id: string) => apiClient.patch<NotificationRead>(`${API_V1}/notifications/${id}/read`),
  markAllRead: () => apiClient.post<{ updated: number }>(`${API_V1}/notifications/me/read-all`),
};
