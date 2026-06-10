import { apiRequest } from './client';

export type NotificationType = 'breach' | 'security' | 'privacy' | 'system' | 'reminder';

export type NotificationMetadata = Record<string, unknown> & {
  targetHref?: string;
  targetLabel?: string;
  targetRoute?: string;
  targetUrl?: string;
};

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: NotificationMetadata | null;
  readAt?: string | null;
  createdAt: string;
}

export const notificationsApi = {
  list: (token: string, params?: { limit?: number; offset?: number }) => {
    const search = new URLSearchParams();
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.offset) search.set('offset', String(params.offset));
    const suffix = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<NotificationItem[]>(`/notifications/me${suffix}`, { token });
  },
  markRead: (token: string, id: string) =>
    apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH', token }),
};
