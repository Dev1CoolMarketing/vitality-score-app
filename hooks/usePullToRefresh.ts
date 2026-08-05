import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/hooks/useAuth';

type PullToRefreshOptions = {
  extraRefresh?: () => Promise<void>;
};

/**
 * Ceiling on how long the spinner may stay up. Promise.allSettled waits for
 * every task, so a single refetch that never settles (offline socket, a query
 * with no timeout) would leave the control spinning and the content held down
 * with a gap above it. The refresh keeps running; we just stop showing it.
 */
const REFRESH_TIMEOUT_MS = 10_000;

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
      let cancelTimeout = () => {};
      await Promise.race([
        Promise.allSettled(tasks),
        new Promise<void>((resolve) => {
          const id = setTimeout(resolve, REFRESH_TIMEOUT_MS);
          cancelTimeout = () => clearTimeout(id);
        }),
      ]);
      cancelTimeout();
    } finally {
      setRefreshing(false);
    }
  }, [extraRefresh, queryClient, refreshCustomerData, refreshing, status]);

  return { refreshing, onRefresh };
}
