import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/hooks/useAuth';

type PullToRefreshOptions = {
  extraRefresh?: () => Promise<void>;
};

export function usePullToRefresh(options: PullToRefreshOptions = {}) {
  const { extraRefresh } = options;
  const [refreshing, setRefreshing] = useState(false);
  const queryClient = useQueryClient();
  const { refreshCustomerData, status } = useAuth();

  const onRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const tasks: Promise<unknown>[] = [];
      tasks.push(queryClient.refetchQueries({ type: 'active' }));
      if (status === 'authenticated') {
        tasks.push(refreshCustomerData());
      }
      if (extraRefresh) {
        tasks.push(extraRefresh());
      }
      await Promise.allSettled(tasks);
    } finally {
      setRefreshing(false);
    }
  }, [extraRefresh, queryClient, refreshCustomerData, refreshing, status]);

  return { refreshing, onRefresh };
}
