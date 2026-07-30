import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { ApiError } from '@/lib/api/client';

/**
 * Offline detection without a new dependency.
 *
 * `apiRequest` already wraps a failed fetch as `ApiError(0, 'Network request failed')`, so a
 * status of 0 from any query is an unambiguous "the request never reached the server"
 * signal — distinct from a 4xx/5xx, which means we're online and something else is wrong.
 * On web we additionally trust `navigator.onLine`, which reports faster than a failed fetch.
 */
export const isNetworkError = (error: unknown) =>
  error instanceof ApiError && error.status === 0;

export function useOfflineState(errors: unknown[]) {
  const [browserOffline, setBrowserOffline] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => setBrowserOffline(!window.navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hasNetworkError = useMemo(() => errors.some(isNetworkError), errors);

  return browserOffline || hasNetworkError;
}
