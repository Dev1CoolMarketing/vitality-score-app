import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/hooks/useAuth';
import { notificationsApi, type NotificationItem } from '@/lib/api/notifications';

export const notificationsQueryKeys = {
  all: ['notifications'] as const,
  list: (token: string | null) => [...notificationsQueryKeys.all, token] as const,
};

function replaceNotification(items: NotificationItem[] | undefined, updated: NotificationItem) {
  if (!items?.length) {
    return items ?? [];
  }

  return items.map((item) => (item.id === updated.id ? { ...item, readAt: updated.readAt } : item));
}

export function useNotifications() {
  const { status, accessToken } = useAuth();
  const queryClient = useQueryClient();
  const isAuthenticated = status === 'authenticated' && Boolean(accessToken);
  const queryKey = notificationsQueryKeys.list(accessToken);

  const query = useQuery({
    queryKey,
    queryFn: async () => notificationsApi.list(accessToken ?? ''),
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => notificationsApi.markRead(accessToken ?? '', id),
    onSuccess: (updated) => {
      queryClient.setQueryData<NotificationItem[]>(queryKey, (current) =>
        replaceNotification(current, updated),
      );
    },
  });

  const items = query.data ?? [];
  const { refetch } = query;
  const { mutateAsync: markReadAsync, isPending: isMarkingRead } = markReadMutation;
  const unreadCount = useMemo(
    () => items.reduce((count, item) => count + (item.readAt ? 0 : 1), 0),
    [items],
  );

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    await refetch();
  }, [isAuthenticated, refetch]);

  const markRead = useCallback(
    async (id: string) => {
      if (!accessToken) {
        return null;
      }
      return markReadAsync(id);
    },
    [accessToken, markReadAsync],
  );

  return {
    ...query,
    items,
    unreadCount,
    refresh,
    markRead,
    isAuthenticated,
    isMarkingRead,
  };
}
