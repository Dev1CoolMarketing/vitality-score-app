import { BRAND_SITE_URL } from '@/lib/branding';

const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8080/v1';
const rawProviderPortalUrl = process.env.EXPO_PUBLIC_PROVIDER_PORTAL_URL ?? 'https://vendor.t-shots.com';
const rawLocalProviderPortalUrl =
  process.env.EXPO_PUBLIC_VENDOR_URL ?? process.env.NEXT_PUBLIC_VENDOR_URL ?? 'http://localhost:3000';
const rawTshotsWebUrl = process.env.EXPO_PUBLIC_TSHOTS_WEB_URL ?? BRAND_SITE_URL;
const rawTshotsAppStoreUrl =
  process.env.EXPO_PUBLIC_TSHOTS_APP_STORE_URL ??
  'https://apps.apple.com/us/app/vitality-score/id6774288154';
// No Play listing yet for either variant. Left empty on purpose: the Android
// update check treats an empty value as "not published" and skips entirely.
// Set EXPO_PUBLIC_TSHOTS_PLAY_STORE_URL per build profile once one exists.
const rawTshotsPlayStoreUrl = process.env.EXPO_PUBLIC_TSHOTS_PLAY_STORE_URL ?? '';
const rawSupabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const rawSupabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

const isLocalHostname = (hostname: string) =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';

const normalizeProviderPortalUrl = (value: string) =>
  value.replace('vendor.tshots.com', 'vendor.t-shots.com').replace(/\/$/, '');
const normalizeUrl = (value: string) => value.replace(/\/$/, '');

export const API_BASE_URL = rawBaseUrl.replace(/\/$/, '');
const browserHostname =
  typeof window !== 'undefined' && window.location ? window.location.hostname : null;
export const PROVIDER_PORTAL_URL =
  browserHostname && isLocalHostname(browserHostname)
    ? rawLocalProviderPortalUrl.replace(/\/$/, '')
    : normalizeProviderPortalUrl(rawProviderPortalUrl);
export const TSHOTS_WEB_URL = normalizeUrl(rawTshotsWebUrl);
export const TSHOTS_APP_STORE_URL = normalizeUrl(rawTshotsAppStoreUrl);
export const TSHOTS_PLAY_STORE_URL = normalizeUrl(rawTshotsPlayStoreUrl);
export const SUPABASE_URL = rawSupabaseUrl.replace(/\/$/, '');
export const SUPABASE_ANON_KEY = rawSupabaseAnonKey;

export function resolveTshotsWebsiteUrl() {
  if (typeof window !== 'undefined' && window.location && isLocalHostname(window.location.hostname)) {
    return normalizeUrl(window.location.origin);
  }

  return TSHOTS_WEB_URL;
}

function safeHost(value: string) {
  if (!value.trim()) {
    return null;
  }

  try {
    return new URL(value).host;
  } catch {
    return 'invalid';
  }
}

export function getMissingCriticalEnvKeys() {
  const missingKeys: string[] = [];

  if (!SUPABASE_URL) {
    missingKeys.push('EXPO_PUBLIC_SUPABASE_URL');
  }

  if (!SUPABASE_ANON_KEY) {
    missingKeys.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  }

  return missingKeys;
}

export function getRuntimeConfigSnapshot() {
  return {
    apiBaseUrlHost: safeHost(API_BASE_URL),
    providerPortalHost: safeHost(PROVIDER_PORTAL_URL),
    tshotsWebHost: safeHost(TSHOTS_WEB_URL),
    supabaseUrlHost: safeHost(SUPABASE_URL),
    hasSupabaseAnonKey: Boolean(SUPABASE_ANON_KEY),
    hasCmsUrl: Boolean(process.env.EXPO_PUBLIC_CMS_URL),
    hasMapboxToken: Boolean(process.env.EXPO_PUBLIC_MAPBOX_TOKEN),
    hasTshotsAppStoreUrl: Boolean(process.env.EXPO_PUBLIC_TSHOTS_APP_STORE_URL),
    hasTshotsPlayStoreUrl: Boolean(process.env.EXPO_PUBLIC_TSHOTS_PLAY_STORE_URL),
  };
}
