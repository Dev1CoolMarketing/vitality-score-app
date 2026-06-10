import { useCallback, useMemo } from 'react';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';

// Build a login redirect helper that remembers the current route (including query) and
// sends it as ?returnTo=… to the login screen.
export function useLoginRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams();

  const currentHref = useMemo(() => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (Array.isArray(value)) {
        value.forEach((entry) => {
          if (entry != null) query.append(key, String(entry));
        });
      } else if (value != null) {
        query.append(key, String(value));
      }
    });
    const href = query.toString() ? `${pathname}?${query.toString()}` : pathname;
    return href.startsWith('/') ? href : '/(tabs)';
  }, [params, pathname]);

  const pushLogin = useCallback(() => {
    router.push({
      pathname: '/(auth)/login',
      params: { returnTo: currentHref },
    } as const);
  }, [currentHref, router]);

  const replaceLogin = useCallback(() => {
    router.replace({
      pathname: '/(auth)/login',
      params: { returnTo: currentHref },
    } as const);
  }, [currentHref, router]);

  return { pushLogin, replaceLogin, returnTo: currentHref };
}
