import { TSHOTS_APP_STORE_URL, TSHOTS_PLAY_STORE_URL } from '@/lib/config';
import { isStoreVersionNewer, parseAndroidPlayVersion, parseIosLookupResult } from '@/lib/appUpdate';
import { TRADEMARK_NAME } from '@/lib/branding';
import { getTraceErrorDetails, recordStartupTrace } from '@/lib/startupTrace';

export type AppUpdateReason = 'launch' | 'foreground';

type UpdateCheckResult = {
  isAvailable: boolean;
  manifest?: {
    id?: string;
  } | null;
};

type StartupTraceRecorder = typeof recordStartupTrace;
type TraceErrorResolver = typeof getTraceErrorDetails;

export type StoreUpdatePrompt = {
  kind: 'store';
  confirmLabel: 'Update';
  latestVersion: string;
  message: string;
  promptKey: string;
  storeUrl: string;
  title: 'Update available';
};

export type OtaUpdatePrompt = {
  kind: 'ota';
  confirmLabel: 'Install';
  message: string;
  promptKey: string;
  title: 'Update ready';
  updateId: string;
};

export type AvailableAppUpdatePrompt = StoreUpdatePrompt | OtaUpdatePrompt;

type ResolveAvailableAppUpdateArgs = {
  androidPackageName?: string | null;
  bundleIdentifier?: string | null;
  channel?: string | null;
  checkForUpdateAsync: () => Promise<UpdateCheckResult>;
  currentVersion?: string | null;
  fetchImpl?: typeof fetch;
  getTraceError?: TraceErrorResolver;
  isDevEnvironment?: boolean;
  platformOs: string;
  playStoreUrlFallback?: string;
  recordTrace?: StartupTraceRecorder;
  reason: AppUpdateReason;
  runtimeUpdatesEnabled: boolean;
  storeUrlFallback?: string;
};

type ApplyOtaUpdateArgs = {
  fetchUpdateAsync: () => Promise<unknown>;
  getTraceError?: TraceErrorResolver;
  recordTrace?: StartupTraceRecorder;
  reloadAsync: () => Promise<unknown>;
};

// Store checks only make sense on a released build. This app ships one channel
// per brand variant ("vitality-production", "vigor-production"), so match the
// suffix rather than a single literal channel name.
export function isProductionChannel(channel?: string | null): boolean {
  const normalized = channel?.trim().toLowerCase() ?? '';
  return normalized === 'production' || normalized.endsWith('-production');
}

export async function checkIosStoreUpdate({
  bundleIdentifier,
  currentVersion,
  fetchImpl = fetch,
  storeUrlFallback = TSHOTS_APP_STORE_URL,
}: {
  bundleIdentifier?: string | null;
  currentVersion?: string | null;
  fetchImpl?: typeof fetch;
  storeUrlFallback?: string;
}): Promise<StoreUpdatePrompt | null> {
  if (!bundleIdentifier || !currentVersion) {
    return null;
  }

  const response = await fetchImpl(
    `https://itunes.apple.com/lookup?bundleId=${encodeURIComponent(bundleIdentifier)}&country=us`,
  );
  if (!response.ok) {
    throw new Error(`App Store lookup failed with status ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const { latestVersion, storeUrl } = parseIosLookupResult(payload);

  if (!latestVersion || !isStoreVersionNewer(currentVersion, latestVersion)) {
    return null;
  }

  return {
    kind: 'store',
    confirmLabel: 'Update',
    latestVersion,
    message: `A newer version of ${TRADEMARK_NAME} is available in the App Store. Update now for the latest fixes and improvements.`,
    promptKey: `store:${latestVersion}`,
    storeUrl: storeUrl ?? storeUrlFallback,
    title: 'Update available',
  };
}

export async function checkAndroidStoreUpdate({
  packageName,
  currentVersion,
  fetchImpl = fetch,
  storeUrlFallback = TSHOTS_PLAY_STORE_URL,
}: {
  packageName?: string | null;
  currentVersion?: string | null;
  fetchImpl?: typeof fetch;
  storeUrlFallback?: string;
}): Promise<StoreUpdatePrompt | null> {
  if (!packageName || !currentVersion) {
    return null;
  }

  const detailsUrl = `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageName)}&hl=en&gl=US`;
  const response = await fetchImpl(detailsUrl);
  if (response.status === 404) {
    // Listing not published (yet) — nothing to prompt.
    return null;
  }
  if (!response.ok) {
    throw new Error(`Play Store lookup failed with status ${response.status}`);
  }

  const html = await response.text();
  const latestVersion = parseAndroidPlayVersion(html);

  if (!latestVersion || !isStoreVersionNewer(currentVersion, latestVersion)) {
    return null;
  }

  return {
    kind: 'store',
    confirmLabel: 'Update',
    latestVersion,
    message: `A newer version of ${TRADEMARK_NAME} is available on Google Play. Update now for the latest fixes and improvements.`,
    promptKey: `store:${latestVersion}`,
    storeUrl: storeUrlFallback || detailsUrl,
    title: 'Update available',
  };
}

export async function resolveAvailableAppUpdate({
  androidPackageName,
  bundleIdentifier,
  channel,
  checkForUpdateAsync,
  currentVersion,
  fetchImpl = fetch,
  getTraceError = getTraceErrorDetails,
  isDevEnvironment = false,
  platformOs,
  playStoreUrlFallback = TSHOTS_PLAY_STORE_URL,
  recordTrace = recordStartupTrace,
  reason,
  runtimeUpdatesEnabled,
  storeUrlFallback = TSHOTS_APP_STORE_URL,
}: ResolveAvailableAppUpdateArgs): Promise<AvailableAppUpdatePrompt | null> {
  if (platformOs === 'web' || isDevEnvironment) {
    return null;
  }

  try {
    if (platformOs === 'ios' && isProductionChannel(channel)) {
      const storeUpdate = await checkIosStoreUpdate({
        bundleIdentifier,
        currentVersion,
        fetchImpl,
        storeUrlFallback,
      });
      if (storeUpdate) {
        recordTrace('app_store_update_available', {
          currentVersion: currentVersion ?? null,
          latestVersion: storeUpdate.latestVersion,
          reason,
        });
        return storeUpdate;
      }
    }

    // Neither brand has a Play listing yet, so an unset Play URL means "skip"
    // rather than "scrape a page that 404s on every launch".
    if (platformOs === 'android' && isProductionChannel(channel) && playStoreUrlFallback) {
      const storeUpdate = await checkAndroidStoreUpdate({
        packageName: androidPackageName,
        currentVersion,
        fetchImpl,
        storeUrlFallback: playStoreUrlFallback,
      });
      if (storeUpdate) {
        recordTrace('app_store_update_available', {
          currentVersion: currentVersion ?? null,
          latestVersion: storeUpdate.latestVersion,
          reason,
        });
        return storeUpdate;
      }
    }

    if (!runtimeUpdatesEnabled || !channel) {
      return null;
    }

    const updateCheck = await checkForUpdateAsync();
    if (!updateCheck.isAvailable) {
      return null;
    }

    const updateId = updateCheck.manifest?.id ? String(updateCheck.manifest.id) : 'latest';
    recordTrace('ota_update_available', {
      channel,
      reason,
      updateId,
    });

    return {
      kind: 'ota',
      confirmLabel: 'Install',
      message: `A new ${TRADEMARK_NAME} update is ready to install. Update now to load the latest improvements.`,
      promptKey: `ota:${updateId}`,
      title: 'Update ready',
      updateId,
    };
  } catch (error) {
    recordTrace('app_update_check_failed', {
      reason,
      ...getTraceError(error),
    });
    return null;
  }
}

export async function applyOtaUpdate({
  fetchUpdateAsync,
  getTraceError = getTraceErrorDetails,
  recordTrace = recordStartupTrace,
  reloadAsync,
}: ApplyOtaUpdateArgs): Promise<boolean> {
  try {
    await fetchUpdateAsync();
    await reloadAsync();
    return true;
  } catch (error) {
    recordTrace('ota_update_apply_failed', getTraceError(error));
    return false;
  }
}
