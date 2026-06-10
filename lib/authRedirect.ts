import { Platform } from 'react-native';
import { appendAuthEmailBrand } from './authEmailBrand';

export type AuthRedirectKind = 'verify' | 'reset';

const PATHS: Record<AuthRedirectKind, string> = {
  verify: '/verify',
  reset: '/reset',
};

const NATIVE_REDIRECTS: Record<AuthRedirectKind, string> = {
  verify: 'vitalityscore://verify',
  reset: 'vitalityscore://reset',
};

function isLocalOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]';
  } catch {
    return false;
  }
}

function fallbackRedirect(kind: AuthRedirectKind): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}${PATHS[kind]}`;
  }
  return NATIVE_REDIRECTS[kind];
}

export function resolveAuthRedirect(kind: AuthRedirectKind, override?: string): string {
  const fallback = appendAuthEmailBrand(fallbackRedirect(kind));
  const candidate = override?.trim();
  if (!candidate) {
    return fallback;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && isLocalOrigin(window.location.origin)) {
    return fallback;
  }

  if (candidate.startsWith('vitalityscore://') || candidate.startsWith('exp+vitality-score-app://')) {
    return Platform.OS === 'web' ? fallback : appendAuthEmailBrand(candidate);
  }

  if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
    try {
      const parsed = new URL(candidate);
      if (!parsed.pathname || parsed.pathname === '/') {
        parsed.pathname = PATHS[kind];
        parsed.search = '';
        parsed.hash = '';
      }
      return appendAuthEmailBrand(parsed.toString());
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export function resolveAuthCallbackRedirect(url: string): string | null {
  try {
    const parsed = new URL(url);
    const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const readParam = (key: string) => parsed.searchParams.get(key) ?? hashParams.get(key) ?? '';
    const type = readParam('type').trim().toLowerCase();
    const hasCode = readParam('code').trim().length > 0;
    const hasToken = readParam('token').trim().length > 0;
    const hasTokenHash = readParam('token_hash').trim().length > 0;
    const hasAccessToken = readParam('access_token').trim().length > 0;
    const hasRefreshToken = readParam('refresh_token').trim().length > 0;
    const hasErrorState =
      readParam('error_code').trim().length > 0 || readParam('error_description').trim().length > 0;

    if (!hasCode && !hasToken && !hasTokenHash && !hasAccessToken && !hasRefreshToken && !hasErrorState) {
      return null;
    }

    const pathname = type === 'recovery' ? PATHS.reset : PATHS.verify;

    return `${pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}
